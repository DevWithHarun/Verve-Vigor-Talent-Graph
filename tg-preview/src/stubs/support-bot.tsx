// Preview stand-in for the real AI support bot (keeps the floating button in place).
export function LandingSupportBot() {
  return (
    <button
      aria-label="Support bot (preview stub)"
      className="fixed bottom-24 right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#0D9488] text-white shadow-2xl md:bottom-5 md:right-5"
      onClick={() => alert('The real AI support bot appears here in the full app.')}
    >
      <i className="fa-solid fa-robot text-xl"></i>
    </button>
  );
}
