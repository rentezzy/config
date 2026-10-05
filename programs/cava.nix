{ ... }:
{
  programs.cava = {
    enable = true;
    package = null;

    settings = {
      general = {
        "live-config" = 1;
        framerate = 120;
        autosens = 1;
        sensitivity = 95;

        bars = 0;
        bar_width = 2;
        bar_spacing = 1;
        center_align = 1;
        max_height = 90;

        lower_cutoff_freq = 35;
        higher_cutoff_freq = 8000;
      };

      input = {
        method = "coreaudio";
        source = "tap";
      };

      output = {
        method = "noncurses";
        orientation = "bottom";

        # left-to-right normal spectrum, not mirrored
        channels = "mono";
        mono_option = "average";

        reverse = 0;
        xaxis = "none";
        waveform = 0;
        synchronized_sync = 1;
        show_idle_bar_heads = 1;
      };

      color = {
        gradient = 1;
        gradient_count = 4;

        gradient_color_1 = "'#03FF87'";
        gradient_color_2 = "'#2dd4bf'";
        gradient_color_3 = "'#5eead4'";
        gradient_color_4 = "'#05FFF4'";
      };

      smoothing = {
        monstercat = 0;
        noise_reduction = 84;
        waves = 0;
      };

      eq = {
        "1" = 1.15;
        "2" = 1.10;
        "3" = 1.05;
        "4" = 1.00;
        "5" = 0.96;
        "6" = 0.96;
        "7" = 1.00;
        "8" = 1.05;
        "9" = 1.10;
        "10" = 1.15;
      };
    };
  };
}
