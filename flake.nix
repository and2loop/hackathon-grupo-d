{
  description = "480 Academy · herramientas del proyecto (Node para la API, las pruebas y la app Expo)";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs = { nixpkgs, ... }:
    let
      sistemas = [ "x86_64-linux" "aarch64-linux" "x86_64-darwin" "aarch64-darwin" ];
      paraCada = f: nixpkgs.lib.genAttrs sistemas (s: f nixpkgs.legacyPackages.${s});
    in {
      # `nix develop`: Node 22 (trae node:sqlite para la API y npx para Expo).
      devShells = paraCada (pkgs: {
        default = pkgs.mkShell { packages = [ pkgs.nodejs_22 ]; };
      });
    };
}
