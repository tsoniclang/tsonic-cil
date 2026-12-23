import { IdList } from "@base/id-list";
import type { InstanceId } from "@core/key";
import type { mut } from "@platform/core";
import { ilCall, ilLeave, ilReturn, ilStoreLocal, ilLoadLocal } from "../../metadata/opcode.js";
import { elementInt32 } from "../../metadata/signature.js";
import { Frame } from "../emit/frame.js";
import type { Link } from "../emit/link.js";
import { uncaught } from "../runtime/catalog.js";
import { typeException } from "../runtime/framework.js";
import { Invoke, Region, regionCatch, WithLocal, WithNumber } from "../tree/instruction.js";
import { Method } from "../tree/method.js";
import type { ClrType } from "../tree/type.js";

// The method that .NET calls first: it calls `main` and gives the exit code. An error that nobody caught is printed.
export function addStart(link: mut<Link>, main: InstanceId): void {
    const called = link.method(main);
    const number = link.tree.plain(elementInt32);
    const print = uncaught(link.tree);
    const errors = link.tree.types.add(typeException);
    let frame = new Frame(link, 0, 0);
    const code = frame.local(null, number);
    const end = frame.target();
    frame.enter();
    frame.add(new Invoke(ilCall, called));
    frame.add(new WithNumber(0));
    frame.add(new WithLocal(ilStoreLocal, code));
    frame.jump(ilLeave, end);
    const body = frame.leave();
    frame.enter();
    frame.add(new Invoke(ilCall, print));
    frame.add(new WithLocal(ilStoreLocal, code));
    frame.jump(ilLeave, end);
    const handler = frame.leave();
    frame.add(new Region(regionCatch, body, handler, errors));
    frame.mark(end);
    frame.add(new WithLocal(ilLoadLocal, code));
    frame.run(ilReturn);
    const complete = frame.finish();
    const signature = link.tree.signature(new IdList<ClrType>(), number);
    const whole = link.tree.whole;
    const start = link.tree.addMethod(new Method(whole, "main", signature, null, complete));
    link.tree.start = start;
}
