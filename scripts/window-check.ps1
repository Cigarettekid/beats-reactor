param([long]$Handle, [int]$Locked)
$ErrorActionPreference = 'Stop'
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class WindowProbe {
    [StructLayout(LayoutKind.Sequential)] public struct Rect { public int left,top,right,bottom; }
    [StructLayout(LayoutKind.Sequential)] public struct Point { public int x,y; }
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr w,out Rect r);
    [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(Point p);
    [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr w,uint flags);
    [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr w,int index);
}
"@
$window = [IntPtr]$Handle
$rect = New-Object WindowProbe+Rect
if (-not [WindowProbe]::GetWindowRect($window,[ref]$rect)) { throw 'Missing widget HWND' }
$point = New-Object WindowProbe+Point
$point.x = ($rect.left + $rect.right) / 2
$point.y = ($rect.top + $rect.bottom) / 2
$hit = [WindowProbe]::GetAncestor([WindowProbe]::WindowFromPoint($point),2)
$style = [WindowProbe]::GetWindowLong($window,-20)
if (($style -band 8) -eq 0) { throw 'Missing topmost window style' }
if (($hit -eq $window) -eq [bool]$Locked) { throw "Unexpected hit-test result, locked=$Locked hit=$hit widget=$window" }
Write-Output "Native topmost and center hit-test passed, locked=$Locked"
