using System;
using System.Collections.Generic;
using System.Globalization;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;

sealed class Program
{
    static readonly JavaScriptSerializer json = new JavaScriptSerializer();
    static void Send(object data)
    {
        Console.WriteLine(json.Serialize(data));
    }
    static void Free(object o)
    {
        if (o != null && Marshal.IsComObject(o))
            Marshal.ReleaseComObject(o);
    }
    static string DeviceId(IDevice d)
    {
        string id;
        d.GetId(out id);
        return id;
    }
    static string Name(IDevice d)
    {
        IStore store;
        d.OpenPropertyStore(0, out store);
        try
        {
            var k = new Key { fmt = new Guid("A45C254E-DF1C-4EFD-8020-67D146A850E0"), pid = 14 };
            Variant v;
            store.GetValue(ref k, out v);
            try
            {
                return v.type == 31 ? Marshal.PtrToStringUni(v.value) : DeviceId(d);
            }
            finally
            {
                Variant.PropVariantClear(ref v);
            }
        }
        finally
        {
            Free(store);
        }
    }
    static List<object> List(IDevices e)
    {
        ICollection list;
        e.EnumAudioEndpoints(0, 1, out list);
        var result = new List<object>();
        try
        {
            uint count;
            list.GetCount(out count);
            for (uint i = 0; i < count; i++)
            {
                IDevice d;
                list.Item(i, out d);
                try
                {
                    result.Add(new { id = DeviceId(d), name = Name(d) });
                }
                finally
                {
                    Free(d);
                }
            }
        }
        finally
        {
            Free(list);
        }
        return result;
    }
    static void Run(string selected, double gate)
    {
        IDevices e = (IDevices) new MMDevices();
        IDevice d = null;
        IClient client = null;
        ICapture grab = null;
        try
        {
            Send(new { type = "devices", devices = List(e) });
            if (selected == "")
                e.GetDefaultAudioEndpoint(0, 1, out d);
            else
                e.GetDevice(selected, out d);
            string id = DeviceId(d);
            Guid iid = typeof(IClient).GUID;
            object obj;
            d.Activate(ref iid, 23, IntPtr.Zero, out obj);
            client = (IClient)obj;
            IntPtr fmt;
            client.GetMixFormat(out fmt);
            int rate, channels, bits, stride, tag;
            try
            {
                tag = (ushort)Marshal.ReadInt16(fmt);
                channels = Marshal.ReadInt16(fmt, 2);
                rate = Marshal.ReadInt32(fmt, 4);
                stride = Marshal.ReadInt16(fmt, 12);
                bits = Marshal.ReadInt16(fmt, 14);
                if (tag == 65534)
                {
                    Guid sub = (Guid)Marshal.PtrToStructure(IntPtr.Add(fmt, 24), typeof(Guid));
                    tag = sub == new Guid("00000003-0000-0010-8000-00aa00389b71")   ? 3
                          : sub == new Guid("00000001-0000-0010-8000-00aa00389b71") ? 1
                                                                                    : 0;
                }
                if (rate < 8000 || rate > 384000 || channels < 1 || stride != channels * bits / 8 ||
                    !(tag == 3 && bits == 32 || tag == 1 && (bits == 8 || bits == 16 || bits == 24 || bits == 32)))
                    throw new Exception("Unsupported endpoint mix format");
                client.Initialize(0, 0x20000, 400000, 0, fmt, IntPtr.Zero);
            }
            finally
            {
                Marshal.FreeCoTaskMem(fmt);
            }
            iid = typeof(ICapture).GUID;
            client.GetService(ref iid, out obj);
            grab = (ICapture)obj;
            var dsp = new Dsp(rate, gate);
            dsp.Output = a => Send(a);
            client.Start();
            Send(new { type = "capture", endpoint = Name(d), rate = rate });
            var clock = Stopwatch.StartNew();
            long check = 0, packet = 0, lastIdle = 0;
            byte[] bytes = new byte[32768];
            while (true)
            {
                uint n;
                grab.GetNextPacketSize(out n);
                while (n > 0)
                {
                    IntPtr ptr;
                    uint flags, frames;
                    ulong pos, qpc;
                    grab.GetBuffer(out ptr, out frames, out flags, out pos, out qpc);
                    try
                    {
                        if ((flags & 1) != 0)
                            dsp.Reset();
                        bool zero = (flags & 2) != 0;
                        int len = checked((int)frames * stride);
                        if (bytes.Length < len)
                            bytes = new byte[len];
                        if (!zero)
                            Marshal.Copy(ptr, bytes, 0, len);
                        for (int i = 0; i < len; i += stride)
                        {
                            double sum = 0;
                            if (!zero)
                                for (int ch = 0; ch < channels; ch++)
                                    sum += Decode(bytes, i + ch * bits / 8, bits, tag);
                            dsp.Push(sum / channels);
                        }
                    }
                    finally
                    {
                        grab.ReleaseBuffer(frames);
                    }
                    packet = clock.ElapsedMilliseconds;
                    lastIdle = packet;
                    grab.GetNextPacketSize(out n);
                }
                long now = clock.ElapsedMilliseconds;
                if (now - packet > 60 && now - lastIdle >= 20)
                {
                    int missing = (int)(Math.Min(80, now - lastIdle) * rate / 1000);
                    for (int i = 0; i < missing; i++)
                        dsp.Push(0);
                    lastIdle = now;
                }
                if (now - check >= 2000)
                {
                    check = now;
                    Send(new { type = "devices", devices = List(e) });
                    if (selected == "")
                    {
                        IDevice def;
                        e.GetDefaultAudioEndpoint(0, 1, out def);
                        try
                        {
                            if (DeviceId(def) != id)
                                return;
                        }
                        finally
                        {
                            Free(def);
                        }
                    }
                }
                Thread.Sleep(5);
            }
        }
        finally
        {
            Free(grab);
            Free(client);
            Free(d);
            Free(e);
        }
    }
    internal static double Decode(byte[] b, int o, int bits, int tag)
    {
        if (tag == 3)
            return BitConverter.ToSingle(b, o);
        if (bits == 8)
            return (b[o] - 128) / 128.0;
        if (bits == 16)
            return BitConverter.ToInt16(b, o) / 32768.0;
        if (bits == 24)
            return ((b[o] << 8) | (b[o + 1] << 16) | (b[o + 2] << 24)) / 2147483648.0;
        return BitConverter.ToInt32(b, o) / 2147483648.0;
    }
    [MTAThread]
    static int Main(string[] args)
    {
        Console.OutputEncoding = new UTF8Encoding(false);
        try
        {
            if (args.Length == 1 && args[0] == "--test")
            {
                DspTests.Run();
                return 0;
            }
            if (args.Length == 1 && args[0] == "--list")
            {
                var e = (IDevices) new MMDevices();
                try
                {
                    Send(List(e));
                }
                finally
                {
                    Free(e);
                }
                return 0;
            }
            new Thread(delegate() {
                try
                {
                    while (Console.In.ReadLine() != null)
                    {
                    }
                }
                finally
                {
                    Environment.Exit(0);
                }
            }) { IsBackground = true }
                .Start();
            while (true)
                Run(args.Length > 0 ? args[0] : "",
                    args.Length > 1 ? Double.Parse(args[1], CultureInfo.InvariantCulture) : .002);
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine(ex.Message);
            return 1;
        }
    }
}
