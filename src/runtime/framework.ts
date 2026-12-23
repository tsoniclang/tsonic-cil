import { Id } from "@base/id";
import { IdList } from "@base/id-list";
import { elementBoolean, elementText } from "../../metadata/signature.js";
import type { mut } from "@platform/core";
import { ImportedMethod } from "../tree/member.js";
import type { Tree } from "../tree/tree.js";
import { Assembly, type ClrType, Imported, ImportedType } from "../tree/type.js";

// The types and methods of .NET that generated code uses.
const system = new Assembly("System.Runtime", 11, 0xb03f_5f7f, 0x11d5_0a3a);

export const typeObject = new ImportedType(new Imported(system, "System", "Object"), false);
const typeText = new ImportedType(new Imported(system, "System", "String"), false);
export const typeValue = new ImportedType(new Imported(system, "System", "ValueType"), false);
export const typeException = new ImportedType(new Imported(system, "System", "Exception"), false);
// Marks a value type that can hold references.
export const typeStackOnly = new ImportedType(new Imported(system, "System.Runtime.CompilerServices", "IsByRefLikeAttribute"), false);

// String.Equals(a, b)
export function equalTexts(tree: mut<Tree>): Id<ImportedMethod> {
    let inputs = new IdList<ClrType>();
    inputs.append(tree.plain(elementText));
    inputs.append(tree.plain(elementText));
    const owner = tree.types.add(typeText);
    const result = tree.plain(elementBoolean);
    const signature = tree.signature(inputs, result);
    return tree.imports.add(new ImportedMethod(owner, "Equals", signature));
}
