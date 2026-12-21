import { BRAND } from "@/lib/brand";

// Traced from the brand file. The letters take the text colour so the mark
// stays readable on dark surfaces; "IT" is always the logo cyan. The 4px round
// stroke gives the letters their soft corners.
const LETTERS = [
  "M53 30.5H73V85C73 97.5 80 105.5 94 105.5S114 97.5 114 85V30.5H135V85C135 109 119 122.5 94 122.5S53 109 53 85Z",
  "M161 30.5H178.5L224 86.5V30.5H244V122H227L181 66V122H161Z",
  "M395 30.5H463V47.7H415V67.5H458V83.5H415V105.5H465V122H395Z",
];
const D = "M487 30.5H532C560 30.5 578 49 578 76.25S560 122 532 122H487ZM507 48V105H531C547 105 557 93.5 557 76.5S547 48 531 48Z";
const IT = "M268 30.5H284V46.5ZM263 46L284 67V122H263ZM299 30.5H378V47.7H349V122H328V47.7H299Z";

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="50 27 531 99" role="img" aria-label={BRAND.name} className={className} strokeWidth="4" strokeLinejoin="round">
      <g fill="currentColor" stroke="currentColor">
        {LETTERS.map((d) => <path key={d} d={d} />)}
        <path d={D} fillRule="evenodd" />
      </g>
      <path d={IT} fill="#00cffb" stroke="#00cffb" />
    </svg>
  );
}
