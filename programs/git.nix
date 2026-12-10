{ pkgs, ... }:
{
  programs.git = {
    enable = true;
    package = null;

    ignores = [ ".DS_Store" ];

    settings = {
      user.name = "Nikita Dzhezhela";
      user.email = "dzhezhela.nikita@gmail.com";
      push.autoSetupRemote = true;
      user.signingKey = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIDOHhzRhsqWCmE82YGlH0PfaFD5PQz1FD/MkSWK8MYGp";
      gpg.format = "ssh";
      gpg.ssh.program = "/Applications/1Password.app/Contents/MacOS/op-ssh-sign";
      commit.gpgSign = true;
    };

  };
}
