import { Id } from "@base/id";
import { IdList } from "@base/id-list";
import { Table } from "@base/table";
import type { OpCode } from "../../metadata/opcode.js";
import { elementVoid } from "../../metadata/signature.js";
import type { mut, uint32 } from "@platform/core";
import { Definition, type FieldRow, formModule } from "./definition.js";
import { Group, type Instruction, type InstructionId, type Local, Plain } from "./instruction.js";
import { type FieldId, FieldKey, type ImportedMethod, type MethodId, MethodKey, Signature } from "./member.js";
import type { Method } from "./method.js";
import { Rows } from "./rows.js";
import { type ClrType, type ClrTypeId, type DefinitionId, DefinitionKey, PlainType, ReferenceType } from "./type.js";

// One assembly.
export class Tree {
    readonly name: string;
    definitions: Table<DefinitionKey, Definition>;
    fields: Table<FieldKey, FieldRow>;
    methods: Table<MethodKey, Method>;
    types: Rows<ClrType>;
    imports: Rows<ImportedMethod>;
    locals: Rows<Local>;
    instructions: Rows<Instruction>;
    // The class that holds what belongs to the whole assembly. .NET wants it before all others.
    readonly whole: DefinitionId;
    // The method that .NET calls first, or null for a library.
    start: MethodId | null;

    constructor(name: string) {
        this.name = name;
        this.definitions = new Table<DefinitionKey, Definition>();
        this.definitions.append(new Definition("<Module>", formModule));
        this.whole = new Id<DefinitionKey>(0);
        this.fields = new Table<FieldKey, FieldRow>();
        this.methods = new Table<MethodKey, Method>();
        this.types = new Rows<ClrType>();
        this.imports = new Rows<ImportedMethod>();
        this.locals = new Rows<Local>();
        this.instructions = new Rows<Instruction>();
        this.start = null;
    }

    define(this: mut<Tree>, row: Definition): DefinitionId {
        const id = new Id<DefinitionKey>(this.definitions.count());
        this.definitions.append(row);
        return id;
    }

    addField(this: mut<Tree>, row: FieldRow): FieldId {
        const id = new Id<FieldKey>(this.fields.count());
        this.fields.append(row);
        return id;
    }

    addMethod(this: mut<Tree>, row: Method): MethodId {
        const id = new Id<MethodKey>(this.methods.count());
        this.methods.append(row);
        return id;
    }

    plain(this: mut<Tree>, element: uint32): ClrTypeId { return this.types.add(new PlainType(element)); }
    nothing(this: mut<Tree>): ClrTypeId { return this.plain(elementVoid); }
    reference(this: mut<Tree>, target: ClrTypeId): ClrTypeId { return this.types.add(new ReferenceType(target)); }

    signature(this: mut<Tree>, inputs: IdList<ClrType>, result: ClrTypeId): Signature {
        return new Signature(this.types.run(inputs), result, false);
    }

    group(this: mut<Tree>, items: IdList<Instruction>): InstructionId {
        if (items.count() === 1) return items.at(0);
        const run = this.instructions.run(items);
        return this.instructions.add(new Group(run));
    }

    one(this: mut<Tree>, code: OpCode): InstructionId { return this.instructions.add(new Plain(code)); }
}
