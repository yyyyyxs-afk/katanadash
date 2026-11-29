window.Katana = window.Katana || {};

(() => {
  const Audio = window.AudioContext || window.webkitAudioContext;
  let context, mix, noise, nextBeat;
  let muted = false;
  let playing = false;
  let boss = false;
  let stage = 0;
  let beat = 0;
  const scores = [
    { scale: [220, 246.94, 261.63, 329.63, 349.23], phrase: [0, -1, 2, 3, 4, -1, 3, 2, 1, -1, 2, 4, 3, 2, 1, 0], step: .235 },
    { scale: [261.63, 277.18, 349.23, 392, 415.30], phrase: [4, 2, -1, 1, 0, 1, 3, -1, 4, 3, 2, -1, 1, 0, 2, 1], step: .177 },
    { scale: [130.81, 155.56, 174.61, 196, 233.08], phrase: [0, -1, 0, 3, 1, -1, 0, -1, 2, 3, 4, -1, 3, 1, 0, -1], step: .216 },
    { scale: [293.66, 329.63, 369.99, 440, 493.88], phrase: [4, -1, 2, 0, -1, 1, 2, -1, 3, 4, -1, 2, 1, -1, 0, -1], step: .255 },
    { scale: [146.83, 174.61, 196, 220, 261.63], phrase: [0, 2, 4, 3, 2, -1, 1, 2, 4, 3, 4, 2, 1, 0, 2, -1], step: .186 }
  ];

  function tone(at, frequency, end, length, volume, type = "sine") {
    const voice = context.createOscillator();
    const gain = context.createGain();
    voice.type = type;
    voice.frequency.setValueAtTime(frequency, at);
    voice.frequency.exponentialRampToValueAtTime(end, at + length);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(.001, at + length);
    voice.connect(gain).connect(mix);
    voice.start(at);
    voice.stop(at + length);
  }

  function brush(at, frequency, length, volume) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = noise;
    filter.type = "lowpass";
    filter.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(.001, at + length);
    source.connect(filter).connect(gain).connect(mix);
    source.start(at);
    source.stop(at + length);
  }

  const sounds = {
    dash(t) {
      brush(t, 7600, .042, .17);
      brush(t + .014, 3650, .14, .19);
      tone(t, 940, 160, .15, .12, "triangle");
    },
    dash_ready(t) {
      brush(t, 3000, .037, .035);
      tone(t + .012, 1047, 1012, .19, .042, "triangle");
      tone(t + .038, 1568, 1530, .22, .027);
    },
    parry(t, step) {
      const pitch = 2 ** ((step - 1) / 12);
      tone(t, 1980 * pitch, 2390 * pitch, .16, .18, "triangle");
      tone(t + .019, 3090 * pitch, 3850 * pitch, .12, .11);
    },
    intentMax(t) {
      brush(t, 7200, .075, .11);
      tone(t, 1710, 2680, .16, .13, "triangle");
      tone(t + .055, 3210, 3160, .32, .1);
      tone(t + .09, 4790, 4630, .21, .065);
    },
    awakening(t) {
      brush(t, 4100, .27, .21);
      tone(t, 146.83, 73.42, .58, .23, "triangle");
      [293.66, 349.23, 440, 587.33].forEach((note, i) => {
        tone(t + i * .07, note, note, .48, .115, "triangle");
        tone(t + .24, note * 2, note * 2, .65, .052);
      });
    },
    ultimate(t) {
      tone(t, 84, 22, .33, .38);
      tone(t, 146, 46, .19, .21, "triangle");
      brush(t, 560, .25, .27);
      brush(t + .027, 11500, .11, .29);
      tone(t + .034, 3540, 520, .16, .15, "triangle");
      tone(t + .045, 4870, 1780, .093, .075);
      tone(t + .24, 2820, 2770, .47, .17, "triangle");
      tone(t + .24, 4210, 4145, .36, .105);
      tone(t + .246, 6230, 6100, .18, .075);
      tone(t + .32, 2813, 2770, .41, .035);
    },
    ult_kunoichi(t) {
      for (let i = 0; i < 3; i++) {
        const at = t + i * .036;
        brush(at, 9200 + i * 850, .062, .19);
        tone(at, 1750 + i * 620, 440 + i * 280, .12, .13, "triangle");
      }
      tone(t, 295, 720, .14, .12, "square");
    },
    dimension_shatter(t) {
      brush(t, 11800, .095, .25);
      brush(t + .026, 5600, .18, .18);
      tone(t, 180, 34, .26, .26);
      [1920, 2860, 3980, 5310].forEach((note, i) => {
        tone(t + i * .014, note, note * .71, .22, .07, "triangle");
      });
    },
    ult_oni(t) {
      tone(t, 91, 22, .48, .43);
      tone(t, 147, 31, .32, .24, "triangle");
      brush(t, 490, .48, .4);
      brush(t + .036, 2800, .37, .27);
      tone(t + .05, 260, 72, .33, .13, "sawtooth");
      brush(t + .107, 5600, .22, .16);
    },
    katana_slash(t) {
      brush(t, 7700, .074, .17);
      tone(t + .012, 2450, 980, .105, .12, "triangle");
    },
    nodachi_cleave(t) {
      brush(t, 3100, .22, .26);
      tone(t + .025, 224, 52, .23, .22, "triangle");
      tone(t + .038, 1270, 420, .16, .09);
    },
    wakizashi_hit(t) {
      brush(t, 8600, .045, .14);
      tone(t, 2050, 900, .055, .105, "triangle");
      tone(t + .023, 2730, 1340, .064, .077);
    },
    blade_parry(t) {
      tone(t, 2840, 2710, .18, .16, "triangle");
      tone(t + .012, 4600, 4030, .12, .075);
      brush(t, 9500, .048, .12);
    },
    charge_ready(t) {
      tone(t, 2410, 2380, .24, .12, "triangle");
      tone(t + .041, 3620, 3580, .32, .105);
      tone(t + .062, 4830, 4690, .21, .06);
    },
    charge_release(t) {
      brush(t, 9900, .077, .24);
      brush(t + .025, 3900, .22, .20);
      tone(t, 370, 82, .24, .18, "triangle");
      tone(t + .031, 3100, 770, .17, .13, "triangle");
    },
    charge_break(t) {
      brush(t, 11000, .065, .18);
      tone(t, 2950, 1880, .14, .15, "triangle");
      tone(t + .014, 4780, 4160, .15, .09);
    },
    talisman_burst(t) {
      brush(t, 5300, .13, .20);
      tone(t, 312, 73, .16, .16);
      tone(t + .021, 2015, 1480, .13, .08, "triangle");
    },
    ult_blind(t) {
      brush(t, 11200, .068, .28);
      tone(t + .021, 170, 28, .38, .34);
      tone(t + .06, 3420, 2900, .46, .14, "triangle");
      tone(t + .11, 4910, 4740, .4, .07);
    },
    ult_onmyoji(t) {
      tone(t, 174.61, 87.31, .55, .20, "triangle");
      [698.46, 932.33, 1396.91, 1864.66].forEach((note, i) => {
        tone(t + .05 * i, note, note * .98, .46, .12, "triangle");
        tone(t + .05 * i, note * 2.7, note * 2.64, .29, .046);
      });
    },
    ultimateEnd(t) {
      tone(t, 132, 27, .25, .26);
      brush(t, 1950, .16, .19);
    },
    sheathe(t) {
      brush(t, 8700, .027, .13);
      tone(t, 2860, 2350, .17, .11, "triangle");
      tone(t + .025, 3970, 3700, .12, .07);
    },
    cross_slash(t) {
      brush(t, 8100, .07, .18);
      tone(t, 1620, 410, .09, .11, "triangle");
      brush(t + .046, 10600, .082, .20);
      tone(t + .046, 2240, 630, .11, .12, "triangle");
    },
    heavy_slash(t) {
      brush(t, 2850, .22, .28);
      tone(t, 176, 43, .29, .24, "triangle");
      tone(t + .034, 88, 27, .32, .29);
      brush(t + .04, 610, .25, .18);
    },
    clash(t) {
      brush(t, 6900, .10, .25);
      tone(t, 2370, 2690, .42, .19, "triangle");
      tone(t + .018, 4680, 4530, .30, .095);
    },
    posture_break(t) {
      brush(t, 3900, .21, .25);
      tone(t, 186, 63, .53, .31, "triangle");
      tone(t + .023, 564, 294, .40, .12);
    },
    deathblow(t) {
      tone(t, 154, 28, .50, .37, "triangle");
      brush(t + .025, 5100, .15, .29);
      tone(t + .031, 1510, 420, .21, .12);
    },
    style_rank(t) {
      tone(t, 698, 932, .15, .085, "triangle");
      tone(t + .065, 1397, 1750, .19, .072);
    },
    clang(t) { brush(t, 6300, .065, .15); tone(t, 2490, 1840, .13, .12, "triangle"); },
    kunai(t) { tone(t, 740, 310, .075, .09, "triangle"); },
    slash(t) { brush(t, 3300, .18, .17); tone(t, 470, 145, .15, .09); },
    fan(t) { brush(t, 5600, .105, .18); tone(t, 520, 250, .09, .07, "triangle"); },
    bow(t) {
      tone(t, 260, 600, .065, .16, "triangle");
      brush(t + .025, 3500, .23, .2);
      tone(t + .03, 470, 115, .17, .13, "triangle");
    },
    chain(t) {
      brush(t, 5900, .105, .15);
      tone(t, 1740, 1090, .07, .12, "triangle");
      tone(t + .028, 2520, 1490, .08, .09, "triangle");
      tone(t + .06, 1260, 640, .12, .06, "square");
    },
    reprisal(t) {
      tone(t, 92, 52, .38, .21, "triangle");
      tone(t + .09, 181, 99, .33, .13, "triangle");
    },
    spike_trap(t) { brush(t, 2600, .13, .19); tone(t, 420, 155, .13, .11, "square"); },
    curse_burst(t) { brush(t, 1100, .32, .32); tone(t + .03, 310, 77, .42, .2, "triangle"); },
    totem_break(t) {
      brush(t, 4200, .2, .27);
      tone(t, 330, 72, .28, .24, "triangle");
      tone(t + .025, 2170, 640, .16, .12, "triangle");
    },
    blast(t) { brush(t, 630, .42, .48); tone(t, 110, 27, .43, .32); },
    thunder(t) { brush(t, 2200, .33, .32); tone(t, 135, 32, .46, .34, "triangle"); },
    boss_intro(t) {
      tone(t, 126, 34, .48, .42);
      brush(t, 490, .24, .27);
      tone(t + .09, 83, 30, .4, .18, "triangle");
      brush(t + .14, 7400, .19, .18);
      tone(t + .15, 3100, 2180, .33, .13, "triangle");
      tone(t + .16, 4710, 3580, .2, .055);
    },
    gale(t) {
      brush(t, 4900, .34, .22);
      tone(t + .035, 940, 1410, .18, .075, "triangle");
      tone(t + .11, 1730, 2260, .2, .045);
    },
    shrine(t) {
      tone(t, 146, 67, .52, .21, "triangle");
      tone(t + .07, 390, 298, .48, .085);
      brush(t + .035, 1500, .24, .09);
    },
    cart(t) { brush(t, 1300, .25, .28); tone(t, 250, 75, .17, .13, "square"); },
    musket(t) {
      brush(t, 7600, .07, .46);
      brush(t + .012, 1900, .22, .24);
      tone(t, 210, 42, .17, .3, "triangle");
    },
    frost_cast(t) {
      for (const [i, pitch] of [1320, 1980, 2640].entries()) {
        tone(t + i * .035, pitch, pitch * .94, .19, .072, "triangle");
      }
    },
    brazier(t) {
      brush(t, 520, .5, .4);
      brush(t + .045, 4100, .26, .22);
      tone(t, 123, 32, .37, .28, "triangle");
    },
    moon_mirror(t) {
      [880, 1318.51, 1760].forEach((note, i) => tone(t + i * .06, note, note * .99, .4, .09, "triangle"));
    },
    eclipse_roar(t) {
      brush(t, 440, .55, .36);
      tone(t, 118, 36, .64, .25, "triangle");
      tone(t + .08, 174.61, 55, .48, .12);
    },
    hurt(t) { tone(t, 190, 57, .23, .2, "triangle"); },
    wave(t) { scores[stage].scale.slice(0, 4).forEach((note, i) => tone(t + i * .08, note * 2, note * 2, .23, .1, "triangle")); }
  };

  window.Katana.audio = {
    unlock() {
      if (!Audio) return;
      if (!context) {
        context = new Audio();
        mix = context.createGain();
        mix.gain.value = muted ? 0 : .6;
        mix.connect(context.destination);
        noise = context.createBuffer(1, Math.ceil(context.sampleRate * .5), context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      if (context.state === "suspended" && !document.hidden) context.resume().catch(() => {});
    },
    mute(value) {
      muted = value;
      if (context) mix.gain.setTargetAtTime(value ? 0 : .6, context.currentTime, .018);
    },
    visibility(hidden) {
      if (!context) return;
      if (hidden) context.suspend().catch(() => {});
      else this.unlock();
    },
    music(active, bossFight, stageIndex = stage) {
      if (active !== playing || bossFight !== boss || stageIndex !== stage) {
        nextBeat = undefined;
        if (bossFight !== boss || stageIndex !== stage) beat = 0;
      }
      playing = active;
      boss = bossFight;
      stage = stageIndex;
    },
    play(name, step = 1) {
      if (context && context.state === "running" && !muted) sounds[name](context.currentTime, step);
    },
    tick() {
      if (!playing || !context || context.state !== "running" || muted) return;
      const now = context.currentTime;
      const { scale, phrase, step } = scores[stage];
      if (nextBeat === undefined || nextBeat < now - .1) nextBeat = now;
      while (nextBeat <= now + .055) {
        const note = phrase[beat % phrase.length];
        if (note >= 0) {
          const pitch = scale[note] * (stage === 0 ? 2 : 1);
          if (stage === 0) {
            tone(nextBeat, pitch, pitch * .997, .21, .048, "triangle");
            tone(nextBeat, pitch * 2, pitch * 1.99, .055, .018);
          } else if (stage === 1) {
            tone(nextBeat, pitch * .97, pitch, .19, .054);
            brush(nextBeat, pitch * 3, .13, .034);
          } else if (stage === 3) {
            tone(nextBeat, pitch * 2, pitch * 1.985, .32, .055, "triangle");
            tone(nextBeat + .018, pitch * 4, pitch * 4, .18, .018);
            if (beat % 4 === 0) tone(nextBeat + .06, pitch * 6, pitch * 5.99, .27, .012);
          } else {
            tone(nextBeat, pitch, pitch * .986, .26, .055, "triangle");
          }
        }
        if (stage === 1 && beat % 4 === 2) brush(nextBeat, 1480, .105, .065);
        if (stage === 2 && beat % 4 !== 3) tone(nextBeat, 103, 34, .24, beat % 4 === 0 ? .13 : .075);
        if (boss) {
          if (beat % 2 === 0) tone(nextBeat, 116, 42, .18, .16);
          else brush(nextBeat, 1200, .09, .12);
          if (beat % 4 === 3) tone(nextBeat, scale[4] * 2, scale[3] * 2, .12, .048, "triangle");
        }
        if (beat % 8 === 0) tone(nextBeat, scale[0] / 2, scale[0] / 2, .46, .06, "triangle");
        beat++;
        nextBeat += boss ? step * .67 : step;
      }
    }
  };
})();
