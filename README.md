# Tsonic for .NET

This package compiles [Tsonic](https://github.com/tsoniclang/tsonic) to native programs with .NET 11. It is not finished. The [design](docs/design/HLD.md) describes the finished backend, and its section 6 says what exists. The order of the work is in [docs/work.md](docs/work.md).

## Build and test

Node 22.18 or later and the .NET SDK 11.0.100 are needed. The shared compiler is expected beside this folder, in `../tsonic`, and has to be built first.

```sh
npm install
npm test
```

If `dotnet` is not in the path, `DOTNET_ROOT` names its folder.
