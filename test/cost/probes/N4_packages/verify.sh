#!/bin/bash
# each assembly of list.txt: verified against .NET and the other packages. Needs the tool dotnet-ilverify 11.0.1.
S=${DOTNET_ROOT:-$HOME/.dotnet}/shared/Microsoft.NETCore.App/11.0.0; V=ilverify; L=list.txt
while read -r f; do args=(-r "$S/*.dll"); n=$(basename "$f"); declare -A seen=(["$n"]=1)
 while read -r g; do b=$(basename "$g"); [ -z "${seen[$b]}" ] && [ ! -e "$S/$b" ] && { args+=(-r "$g"); seen[$b]=1; }; done < "$L"; unset seen
 echo "== $f"; timeout 100 "$V" "$f" "${args[@]}" -s System.Private.CoreLib 2>&1; done < "$L"
