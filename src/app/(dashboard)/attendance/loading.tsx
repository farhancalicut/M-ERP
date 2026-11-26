export default function Loading() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3 w-full py-12">
      <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
      <div className="text-center space-y-1">
        <p className="font-semibold text-sm text-foreground">Loading Attendance...</p>
        <p className="text-xs text-muted-foreground">Preparing class register</p>
      </div>
    </div>
  );
}
