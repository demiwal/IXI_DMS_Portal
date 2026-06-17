export function IxiLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="grid h-10 w-10 place-items-center rounded-lg bg-white shadow-sm ring-1 ring-slate-200">
        <div className="text-lg font-black tracking-tight text-ixi-blue">
          I<span className="text-ixi-saffron">X</span><span className="text-ixi-green">I</span>
        </div>
      </div>
      {!compact && (
        <div>
          <div className="text-sm font-bold leading-tight text-ixi-ink">IXI Document</div>
          <div className="text-xs text-slate-500">Management Portal</div>
        </div>
      )}
    </div>
  );
}
