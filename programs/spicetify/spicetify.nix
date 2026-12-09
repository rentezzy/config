{ lib, ... }:
{
  # spicetify-cli comes from Homebrew, which nix-darwin activates before home-manager.
  home.activation.spicetify = lib.hm.dag.entryAfter [ "writeBoundary" ] ''
    run /usr/bin/env PATH="/opt/homebrew/bin:/usr/bin:/bin" bash ${./.}/install.sh \
      || warnEcho "spicetify setup failed, open Spotify once and switch again"
  '';

  # Spotify updates replace the patched files, so re-apply when its version changes.
  launchd.agents.spicetify-reapply = {
    enable = true;
    config = {
      ProgramArguments = [
        "/bin/sh"
        "-c"
        "sleep 20; /opt/homebrew/bin/spicetify -q auto"
      ];
      WatchPaths = [ "/Applications/Spotify.app/Contents/Info.plist" ];
      StandardErrorPath = "/tmp/spicetify-reapply.log";
    };
  };
}
