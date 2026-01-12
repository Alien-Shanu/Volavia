export default function Section({ title, subtitle, children, className = '' }) {
  return (
    <section className={`mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8 ${className}`}>
      {(title || subtitle) && (
        <div className="mb-10">
          {title && (
            <h2 className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {subtitle}
            </p>
          )}
        </div>
      )}
      {children}
    </section>
  )
}
