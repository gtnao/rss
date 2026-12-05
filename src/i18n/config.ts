import messages from "../../messages/ja.json";

export const locale = "ja";

// The Worker runs in UTC and the browser in its own zone: without one zone
// for both, a date rendered on the server differs from the one the browser
// renders over it.
export const timeZone = "Asia/Tokyo";

export { messages };
