# Node library operations on .NET

These notes cover possible implementations for the .NET library work. They describe no tested port. The [scope of node-js](https://github.com/tsoniclang/node-js/blob/main/docs/scope.md) defines the public operations, signatures and results. The [shared contract](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/16-our-libraries.md) applies to every target. The library owns these choices. Neither the backend nor its runtime implements a Node API.

Linux x64 is the first platform to test. The Windows notes identify differences that need tests before support can be claimed. Every operation needs the reference cases, including failure cases. Derive the Node error code from structured OS errors and put the code before the message. A closed pipe or socket must report `EPIPE` without terminating the program.

## Paths, operating system and process

- Use the lexical rules of Node for `basename` with and without a suffix, `dirname`, `extname`, `normalize`, `isAbsolute`, `join`, `relative` and `resolve`. A second absolute component in `join` remains a component. Equal paths give an empty relative path. Read `Environment.CurrentDirectory` for relative inputs. Drive-relative paths on Windows require the current directory on each drive. Test drive roots, UNC paths and different drives separately.
- Derive the separator, line ending and platform name from the OS. Map `RuntimeInformation.ProcessArchitecture` to Node names. Check `Environment.ProcessorCount` against available parallelism, including constrained processes. Use the environment before the user profile directory, `Dns.GetHostName` for the machine name and the platform temporary directory with Node's trailing-separator rules.
- Map process identity and state through `Environment.ProcessId`, `ProcessPath`, `CurrentDirectory` and the environment variable operations. Preserve an absent value separately from an empty string. Check the argument prefix against the contract for native executables. Keep setting the exit code distinct from exiting. Enforce the thread requirement before calling `Environment.Exit`.
- Standard output and error use their respective streams. Write UTF-8 without adding a newline. Child processes need independent tests for start failures, pipes, signals and exit status.

## Files

| Operation | Candidate and required checks |
| --- | --- |
| Metadata | Use native `stat` and `lstat` or Win32 handle metadata with the appropriate reparse-point mode. Isolate macros and time fields in a small native adapter where necessary. Copy metadata at construction. Keep exact sizes within the contract and fractional milliseconds. |
| Existence | Follow links, returning false for missing, invalid and inaccessible paths, including dangling links. |
| Directory creation | Use exclusive `mkdir` or `CreateDirectoryW` directly. Retry missing parents only in recursive mode and distinguish an existing directory from another entry. For a temporary directory, retry exclusive creation with the supplied path prefix. |
| Read and write | Use binary operations such as `File.ReadAllBytes`, `File.WriteAllBytes` and append streams. Decode UTF-8 explicitly to preserve the BOM on read. Write text without a BOM. Complete partial transfers and close all handles on each exit. |
| Copy and list | Check overwrite and exclusive options on `File.Copy`. Extract names from `Directory.EnumerateFileSystemEntries`, excluding the dot entries. |
| Rename and removal | OS rename or `MoveFileExW` without copy fallback preserves cross-volume failure. Use `unlink` or `DeleteFileW` for a missing-file error. In recursive removal respect force, use the directory primitive for directories and never follow directory links. |
| Links | Use native symlink creation or `CreateSymbolicLinkW` with the correct kind and privilege error. Resolve parent links too, using `realpath` or `GetFinalPathNameByHandleW`. |

For promise operations, use asynchronous streams and file calls where possible. Offload blocking metadata, directory and rename operations. Keep owned byte buffers until completion, close handles before delivering the result, and resume on the waiting task's thread. Compare error codes with the synchronous operations. Timers use `Task.Delay` after checking the library's delay rules.

## Digests and randomness

Use `IncrementalHash` for streaming and one-shot digests. Finalize once and dispose the state. Respect encoding and algorithm restrictions, including refusal by the installed provider. Use `Convert.ToHexStringLower` for lowercase hexadecimal, `RandomNumberGenerator.GetBytes` after validating the length and the lowercase D format of `Guid.NewGuid()` for UUIDs.
