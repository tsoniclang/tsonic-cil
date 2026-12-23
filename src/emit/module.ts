import { Id } from "@base/id";
import { IdList } from "@base/id-list";
import { type InstanceId, InstanceKey, type ModuleConstantKey } from "@core/key";
import type { mut, uint32 } from "@platform/core";
import type { Program } from "@program/program";
import { textOfInstance } from "@program/type-text";
import { ilReturn, ilStoreStatic } from "../../metadata/opcode.js";
import { WithField } from "../tree/instruction.js";
import { initializerName, Method, type MethodBody } from "../tree/method.js";
import type { ClrType } from "../tree/type.js";
import { translate } from "./body.js";
import { constantValue } from "./constant.js";
import { Frame } from "./frame.js";
import type { Link } from "./link.js";

function instanceAt(position: uint32): InstanceId { return new Id<InstanceKey>(position); }

// A method for each function, without its body, so that all of them can be called.
function declare(link: mut<Link>, program: Program): void {
    for (let position: uint32 = 0; position < program.rows.instances.count(); position += 1) {
        const id = instanceAt(position);
        const instance = program.rows.instances.at(id);
        const owner = link.modules.of(link.tree, program, instance.module);
        const signature = link.signature(instance.signature);
        const path = program.rows.modules.at(instance.module).path;
        const method = link.tree.addMethod(new Method(owner, textOfInstance(program, id), signature, path, null));
        link.declare(id, method);
    }
}

function complete(link: mut<Link>, id: InstanceId, body: MethodBody): void {
    const method = link.method(id);
    const row = link.tree.methods.at(method);
    const complete = new Method(row.owner, row.name, row.signature, row.path, body);
    link.tree.methods.exchange(method, complete);
}

// Fills the constants that have a field. A value can need more of them, so the list can grow meanwhile.
function initialize(link: mut<Link>, program: Program): void {
    if (link.constants.count() === 0) return;
    let frame = new Frame(link, 0, 0);
    for (let position: uint32 = 0; position < frame.link.constants.count(); position += 1) {
        const id: Id<ModuleConstantKey> = frame.link.constants.at(position);
        constantValue(frame, program, program.rows.moduleConstants.at(id).value);
        const field = frame.link.constant(id);
        frame.add(new WithField(ilStoreStatic, field));
    }
    frame.run(ilReturn);
    const body = frame.finish();
    const nothing = link.tree.nothing();
    const signature = link.tree.signature(new IdList<ClrType>(), nothing);
    const whole = link.tree.whole;
    link.tree.addMethod(new Method(whole, initializerName, signature, null, body));
}

// Everything in the program as one assembly.
export function emitTree(link: mut<Link>, program: Program): void {
    declare(link, program);
    for (let position: uint32 = 0; position < program.rows.instances.count(); position += 1) {
        const id = instanceAt(position);
        const module = program.rows.instances.at(id).module;
        const body = translate(link, program, module, program.rows.instances.at(id).code);
        complete(link, id, body);
    }
    initialize(link, program);
}
