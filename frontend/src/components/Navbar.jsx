function Navbar({ user, onLogout }) {
  return (
    <header className="sticky top-0 z-50 border-b border-emerald-100 bg-white/95 shadow-2xs backdrop-blur-xs">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-3.5">
        <div className="flex items-center gap-2 sm:gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs sm:h-9 sm:w-9">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 sm:h-5 sm:w-5"
              aria-hidden="true"
            >
              <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
              <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
            </svg>
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
            Food<span className="text-emerald-600">Share</span>
          </span>
        </div>

        {user ? (
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-800">
                {user.organizationName || user.name}
              </p>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 capitalize sm:px-3 sm:py-1 sm:text-xs">
              {user.role}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 sm:px-3 sm:text-xs"
            >
              Logout
            </button>
          </div>
        ) : (
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 sm:px-3 sm:text-xs">
            Restaurant &amp; NGO Portal
          </span>
        )}
      </div>
    </header>
  );
}

export default Navbar;
