using System;
sealed class DspTests
{
    static void Check(bool ok, string message)
    {
        if (!ok)
            throw new Exception(message);
    }
    public static void Run()
    {
        int[] tones = { 40, 100, 400, 1000, 4000, 10000 };
        foreach (int rate in new[] { 44100, 48000, 96000 })
        {
            for (int b = 0; b < 6; b++)
            {
                var dsp = new Dsp(rate, .002);
                Analysis last = null;
                bool beat = false;
                int frames = 0;
                dsp.Output = a =>
                {
                    last = a;
                    frames++;
                    beat |= a.onset > .05;
                    foreach (double x in a.bins)
                        Check(x >= 0 && x <= 1, "nonfinite bin");
                };
                for (int i = 0; i < rate; i++)
                    dsp.Push(.4 * Math.Sin(2 * Math.PI * tones[b] * i / rate));
                Check(frames >= 46 && frames <= 50, "analysis cadence");
                int max = 0;
                for (int j = 1; j < 6; j++)
                    if (last.bands[j] > last.bands[max])
                        max = j;
                Check(max == b, "dominance " + rate + " / " + tones[b] + " went to " + max);
                if (b == 1)
                    Check(beat, "low tone onset");
                for (int i = 0; i < rate; i++)
                    dsp.Push(0);
                Check(last.silent && last.bands[b] < .001, "release");
            }
        }
        var mixed = new Dsp(48000, .002);
        Analysis end = null;
        double onset = 0;
        mixed.Output = a =>
        {
            end = a;
            onset = Math.Max(onset, a.onset);
        };
        for (int i = 0; i < 48000; i++)
            mixed.Push(i == 5000 ? 1 : 0);
        Check(end.silent, "impulse release");
        for (int i = 0; i < 48000; i++)
            mixed.Push(.2 * Math.Sin(i * 2 * Math.PI / 480) + .4 * Math.Sin(i * 2 * Math.PI / 48));
        Check(end.bands[1] > .1 && end.bands[3] > .1 && onset > 0, "mixed spectrum");
        mixed.Reset();
        for (int i = 0; i < 48000; i++)
            mixed.Push(double.NaN);
        Check(end.silent, "invalid samples");
        Check(Program.Decode(new byte[] { 0, 0, 128 }, 0, 24, 1) == -1, "signed PCM24");
        Console.WriteLine("Passed 18 tone/rate combinations, onset, release, silence, impulse, mixed tones, " +
                          "discontinuity reset, invalid samples and PCM24.");
    }
}
