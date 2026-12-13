using System;

sealed class Dsp
{
    readonly int N;
    readonly int rate, hop;
    readonly double gate;
    readonly double[] ring, window, re, im;
    readonly double[] edges = { 20, 60, 250, 500, 2000, 6000, 20000 };
    readonly int[] bandMap, binMap, counts = new int[38];
    readonly double[] power = new double[38], levels = new double[38];
    int write, until, filled;
    long samples, seq;
    double peak = .09, previous, fluxMean = .004, lastBeat = -10;
    public Action<Analysis> Output;
    public Dsp(int rate, double gate)
    {
        this.rate = rate;
        this.gate = gate;
        hop = Math.Max(1, rate / 50);
        N = 2048;
        while (N < 2 * hop) N *= 2;
        ring = new double[N];
        window = new double[N];
        re = new double[N];
        im = new double[N];
        bandMap = new int[N / 2 + 1];
        binMap = new int[N / 2 + 1];
        until = N;
        double end = Math.Min(20000, rate / 2.0);
        for (int i = 0; i < N; i++)
            window[i] = .5 - .5 * Math.Cos(2 * Math.PI * i / N);
        for (int k = 0; k < bandMap.Length; k++)
        {
            double hz = k * (double)rate / N;
            bandMap[k] = binMap[k] = -1;
            if (hz < 20 || hz > end)
                continue;
            int b = 0;
            while (b < 5 && hz >= edges[b + 1])
                b++;
            int j = 6 + Math.Min(31, (int)(32 * Math.Log(hz / 20) / Math.Log(end / 20)));
            bandMap[k] = b;
            binMap[k] = j;
            counts[b]++;
            counts[j]++;
        }
    }
    public void Reset()
    {
        Array.Clear(ring, 0, N);
        Array.Clear(levels, 0, 38);
        filled = write = 0;
        until = N;
        previous = 0;
        fluxMean = .004;
        peak = .09;
    }
    public void Push(double x)
    {
        ring[write] = Double.IsNaN(x) || Double.IsInfinity(x) ? 0 : Math.Max(-1, Math.Min(1, x));
        write = (write + 1) % N;
        samples++;
        if (filled < N)
            filled++;
        if (--until > 0)
            return;
        until = hop;
        if (filled == N)
            Analyze();
    }
    void Analyze()
    {
        double sum = 0;
        for (int i = 0; i < N; i++)
        {
            double v = ring[(write + i) % N];
            sum += v * v;
            re[i] = v * window[i];
            im[i] = 0;
        }
        double rms = Math.Sqrt(sum / N), dt = (double)hop / rate, time = (double)samples / rate;
        bool silent = rms <= gate;
        Array.Clear(power, 0, 38);
        if (!silent)
        {
            Fft();
            for (int k = 1; k <= N / 2; k++)
            {
                if (bandMap[k] < 0)
                    continue;
                double p = (re[k] * re[k] + im[k] * im[k]) * 16 / (N * N);
                power[bandMap[k]] += p;
                power[binMap[k]] += p;
            }
        }
        peak += (Math.Max(.06, rms) - peak) * (1 - Math.Exp(-dt / (rms > peak ? 1.5 : 6)));
        double low = Math.Sqrt(power[0] + power[1]), flux = Math.Max(0, low - previous);
        double onset = !silent && flux > Math.Max(.008, fluxMean * 2.8) && time - lastBeat > .16
                           ? Math.Min(1, flux / (peak + .01) * 1.5)
                           : 0;
        if (onset > 0)
            lastBeat = time;
        previous = low;
        fluxMean += (flux - fluxMean) * (1 - Math.Exp(-dt / .6));
        for (int i = 0; i < 38; i++)
        {
            double amplitude = Math.Sqrt(power[i] / Math.Max(1, counts[i]));
            double value = Math.Min(1, Math.Log(1 + 12 * amplitude / (.16 + peak)) / Math.Log(13));
            levels[i] += (value - levels[i]) * (1 - Math.Exp(-dt / (value > levels[i] ? .022 : .11)));
        }
        var a = new Analysis { sequence = seq++, timestampMs = time * 1000, rms = rms, onset = onset, silent = silent };
        Array.Copy(levels, a.bands, 6);
        Array.Copy(levels, 6, a.bins, 0, 32);
        // Below one FFT line per logarithmic bucket, interpolate occupied neighbors.
        for (int i = 0; i < 32; i++)
            if (counts[6 + i] == 0)
            {
                int l = i - 1, r = i + 1;
                while (l >= 0 && counts[l + 6] == 0)
                    l--;
                while (r < 32 && counts[r + 6] == 0)
                    r++;
                a.bins[i] = l < 0     ? (r < 32 ? a.bins[r] : 0)
                            : r >= 32 ? a.bins[l]
                                      : a.bins[l] + (a.bins[r] - a.bins[l]) * (i - l) / (r - l);
            }
        if (Output != null)
            Output(a);
    }
    void Fft()
    {
        for (int i = 1, j = 0; i < N; i++)
        {
            int bit = N >> 1;
            for (; (j & bit) != 0; bit >>= 1)
                j ^= bit;
            j ^= bit;
            if (i < j)
            {
                double tmp = re[i];
                re[i] = re[j];
                re[j] = tmp;
            }
        }
        for (int len = 2; len <= N; len *= 2)
        {
            double theta = -2 * Math.PI / len, wr = Math.Cos(theta), wi = Math.Sin(theta);
            for (int block = 0; block < N; block += len)
            {
                double ar = 1, ai = 0;
                for (int j = 0; j < len / 2; j++)
                {
                    int u = block + j, v = u + len / 2;
                    double tr = ar * re[v] - ai * im[v], ti = ar * im[v] + ai * re[v];
                    re[v] = re[u] - tr;
                    im[v] = im[u] - ti;
                    re[u] += tr;
                    im[u] += ti;
                    double next = ar * wr - ai * wi;
                    ai = ar * wi + ai * wr;
                    ar = next;
                }
            }
        }
    }
}
sealed class Analysis
{
    public int version = 1;
    public long sequence;
    public double timestampMs, rms, onset;
    public bool silent;
    public double[] bands = new double[6], bins = new double[32];
}
