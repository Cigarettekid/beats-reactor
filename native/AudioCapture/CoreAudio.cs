using System;
using System.Runtime.InteropServices;

// Vtable order follows mmdeviceapi.h and audioclient.h in the Windows SDK.
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
class MMDevices
{
}
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IDevices
{
    void EnumAudioEndpoints(int flow, uint mask, out ICollection devices);
    void GetDefaultAudioEndpoint(int flow, int role, out IDevice device);
    void GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IDevice device);
}
[ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface ICollection
{
    void GetCount(out uint n);
    void Item(uint index, out IDevice device);
}
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IDevice
{
    void Activate(ref Guid iid, uint context, IntPtr parameters, [MarshalAs(UnmanagedType.IUnknown)] out object client);
    void OpenPropertyStore(int mode, out IStore store);
    void GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
    void GetState(out uint state);
}
[StructLayout(LayoutKind.Sequential)]
struct Key
{
    public Guid fmt;
    public uint pid;
}
[StructLayout(LayoutKind.Explicit, Size = 24)]
struct Variant
{
    [FieldOffset(0)]
    public ushort type;
    [FieldOffset(8)]
    public IntPtr value;
    [DllImport("ole32.dll")]
    public static extern int PropVariantClear(ref Variant value);
}
[ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IStore
{
    void GetCount(out uint count);
    void GetAt(uint i, out Key k);
    void GetValue(ref Key k, out Variant v);
}
[ComImport, Guid("1CB9AD4C-DBFA-4C32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IClient
{
    void Initialize(int share, uint flags, long duration, long periodicity, IntPtr format, IntPtr session);
    void GetBufferSize(out uint size);
    void GetStreamLatency(out long latency);
    void GetCurrentPadding(out uint padding);
    void IsFormatSupported(int mode, IntPtr format, out IntPtr closest);
    void GetMixFormat(out IntPtr format);
    void GetDevicePeriod(out long def, out long min);
    void Start();
    void Stop();
    void Reset();
    void SetEventHandle(IntPtr h);
    void GetService(ref Guid iid, [MarshalAs(UnmanagedType.IUnknown)] out object capture);
}
[ComImport, Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface ICapture
{
    void GetBuffer(out IntPtr data, out uint frames, out uint flags, out ulong devicePosition, out ulong qpc);
    void ReleaseBuffer(uint frames);
    void GetNextPacketSize(out uint frames);
}
