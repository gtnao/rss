// The places under an element where a passage of text stands, as ranges.
// The passage is matched whatever the white space between its words: text
// selected across paragraphs comes with line breaks the page does not have.
export function findTextRanges(root: Node, passage: string): Range[] {
  const needle = passage.replace(/\s+/g, "");
  if (needle === "") {
    return [];
  }
  // Every letter under the element that is not white space, with where it
  // stands.
  const letters: string[] = [];
  const places: { node: Text; offset: number }[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node != null; node = walker.nextNode()) {
    const text = node as Text;
    for (let offset = 0; offset < text.data.length; offset += 1) {
      const letter = text.data[offset] ?? "";
      if (!/\s/.test(letter)) {
        letters.push(letter);
        places.push({ node: text, offset });
      }
    }
  }
  const haystack = letters.join("");
  const ranges: Range[] = [];
  for (
    let at = haystack.indexOf(needle);
    at !== -1;
    at = haystack.indexOf(needle, at + needle.length)
  ) {
    const start = places[at];
    const end = places[at + needle.length - 1];
    if (start == null || end == null) {
      break;
    }
    const range = document.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset + 1);
    ranges.push(range);
  }
  return ranges;
}
