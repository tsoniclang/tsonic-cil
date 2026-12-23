import { Id } from "@base/id";
import { IdList } from "@base/id-list";
import { type Uint32Vector, zeros } from "@base/uint32-vector";
import type { ExternalId, InstanceId, ModuleConstantId, ModuleConstantKey } from "@core/key";
import type { CallSignature } from "@core/signature";
import { type borrow, Error, is, move, type mut, type owned, type uint32 } from "@platform/core";
import type { Program } from "@program/program";
import type { TypeId } from "@types/type-rows";
import { ilCall, ilLoadInput, ilReturn } from "../../metadata/opcode.js";
import type { Layout } from "../layout/layout.js";
import { passAddress } from "../layout/result.js";
import { Content } from "../layout/shape.js";
import { typeObject } from "../runtime/framework.js";
import type { Links } from "../selection/links.js";
import { OutputModules } from "../selection/modules.js";
import type { CilOptions } from "../selection/options.js";
import { FieldRow } from "../tree/definition.js";
import { type Instruction, Invoke, type Local, WithInput } from "../tree/instruction.js";
import { type FieldId, FieldKey, ImportedMethod, type MethodId, MethodKey, Signature } from "../tree/member.js";
import { constructorName, Method, MethodBody } from "../tree/method.js";
import type { Tree } from "../tree/tree.js";
import { Assembly, type ClrType, type ClrTypeId, DefinedType, Imported, ImportedType } from "../tree/type.js";

// References from a body to everything outside of it.
export class Link {
    readonly program: borrow<Program, program>;
    readonly options: borrow<CilOptions, options>;
    readonly links: borrow<Links, links>;
    layout: Layout;
    modules: OutputModules;
    tree: Tree;
    // Module constants that have a field, in the order of their first use.
    constants: IdList<ModuleConstantKey>;
    // By module constant: its field plus one.
    private fields: Uint32Vector;
    // By instance: its method.
    private methods: Uint32Vector;
    // By type of an object: the method that makes one, plus one.
    private creators: Uint32Vector;

    constructor(program: Program, options: CilOptions, links: Links, layout: owned<Layout>, tree: owned<Tree>) {
        this.program = program;
        this.options = options;
        this.links = links;
        this.layout = move(layout);
        this.modules = new OutputModules(program);
        this.tree = move(tree);
        this.constants = new IdList<ModuleConstantKey>();
        this.fields = zeros(program.rows.moduleConstants.count());
        this.methods = zeros(program.rows.instances.count());
        this.creators = zeros(program.types.count());
    }

    type(this: mut<Link>, type: TypeId): ClrTypeId { return this.layout.type(this.tree, this.program, type); }
    content(this: mut<Link>, content: Content): ClrTypeId { return this.layout.content(this.tree, this.program, content); }

    // The field of a class.
    field(this: mut<Link>, owner: TypeId, position: uint32): FieldId {
        this.type(owner);
        return this.layout.types.field(owner, position);
    }

    declare(this: mut<Link>, instance: InstanceId, method: MethodId): void { this.methods.replace(instance.position, method.position); }
    method(instance: InstanceId): MethodId { return new Id<MethodKey>(this.methods.at(instance.position)); }

    input(signature: CallSignature, position: uint32): Content {
        const input = this.program.rows.inputs.at(this.program.rows.pool.at(signature.inputs, position));
        return new Content(input.type, input.content);
    }

    // The inputs in their order, and then the address for a large result.
    signature(this: mut<Link>, signature: CallSignature): Signature {
        let inputs = new IdList<ClrType>();
        for (let position: uint32 = 0; position < signature.inputs.count; position += 1) {
            const content = this.input(signature, position);
            const type = this.content(content);
            const addressed = this.layout.passing(content).same(passAddress);
            inputs.append(addressed ? this.tree.reference(type) : type);
        }
        const content = new Content(signature.result, signature.content);
        const result = this.content(content);
        if (!this.layout.passing(content).same(passAddress)) return this.tree.signature(inputs, result);
        inputs.append(this.tree.reference(result));
        const nothing = this.tree.nothing();
        return this.tree.signature(inputs, nothing);
    }

    // The function of .NET behind one without a body. It gets the values that are lent for reading.
    external(this: mut<Link>, id: ExternalId): Id<ImportedMethod> {
        const signature = this.program.rows.externals.at(id).signature;
        const row = this.links.row(this.options, id);
        const source = this.links.assembly(this.options, id);
        const assembly = new Assembly(source.name, source.major, source.high, source.low);
        let inputs = new IdList<ClrType>();
        for (let position: uint32 = 0; position < signature.inputs.count; position += 1) {
            const type = this.input(signature, position).type;
            inputs.append(this.type(type));
        }
        const result = this.type(signature.result);
        const called = this.tree.signature(inputs, result);
        const owner = this.tree.types.add(new ImportedType(new Imported(assembly, row.space, row.type), false));
        return this.tree.imports.add(new ImportedMethod(owner, row.method, called));
    }

    // Makes an object with empty fields.
    creator(this: mut<Link>, type: TypeId): MethodId {
        const known = this.creators.at(type.position);
        if (known !== 0) return new Id<MethodKey>(known - 1);
        const id = this.type(type);
        const owner = this.tree.types.at(id);
        if (!is<DefinedType>(owner)) throw new Error("Expected a class");
        const none = this.tree.types.run(new IdList<ClrType>());
        const signature = new Signature(none, this.tree.nothing(), true);
        const parent = this.tree.types.add(typeObject);
        const base = this.tree.imports.add(new ImportedMethod(parent, constructorName, signature));
        let code = new IdList<Instruction>();
        code.append(this.tree.instructions.add(new WithInput(ilLoadInput, 0)));
        code.append(this.tree.instructions.add(new Invoke(ilCall, base)));
        code.append(this.tree.one(ilReturn));
        const locals = this.tree.locals.run(new IdList<Local>());
        const body = new MethodBody(locals, this.tree.group(code), 0);
        const method = this.tree.addMethod(new Method(owner.definition, constructorName, signature, null, body));
        this.creators.replace(type.position, method.position + 1);
        return method;
    }

    constant(this: mut<Link>, id: ModuleConstantId): FieldId {
        const known = this.fields.at(id.position);
        if (known !== 0) return new Id<FieldKey>(known - 1);
        const name = this.program.rows.moduleConstants.at(id).name;
        const module = this.program.rows.moduleConstants.at(id).module;
        const content = this.program.rows.moduleConstants.at(id).type;
        const type = this.type(content);
        const owner = this.modules.of(this.tree, this.program, module);
        const field = this.tree.addField(new FieldRow(owner, name, type));
        this.fields.replace(id.position, field.position + 1);
        this.constants.append(id);
        return field;
    }
}
