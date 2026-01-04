{ pkgs, ... }:
{
  programs.git = {
    enable = true;

    ignores = [ ".DS_Store" ];

    settings = {
      user.name = "Nikita Dzhezhela";
      user.email = "dzhezhela.nikita@gmail.com";
      push.autoSetupRemote = true;
      user.signingKey = "3DB619E96CE5C4DC";
      commit.gpgSign = true;
    };

  };
}
