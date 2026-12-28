export function report(error) {
  document.getElementById("feedback").textContent = error.message;
}

// These Express routes expect a single URL-encoded JSON path segment.
export async function request(route, payload) {
  const url = payload
    ? route + "/" + encodeURIComponent(JSON.stringify(payload))
    : route;
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok || response.redirected)
    throw new Error("Request failed. Please check your login and try again.");
  const result = await response.json();
  if (
    result.error ||
    result.success === false ||
    (result.message && !result.success)
  ) {
    throw new Error(result.message || "Request failed.");
  }
  return result;
}

export function onSubmit(id, action) {
  const form = document.getElementById(id);
  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("button");
    if (button.disabled) return;
    button.disabled = true;
    document.getElementById("feedback").textContent = "";
    try {
      await action(Object.fromEntries(new FormData(form)));
    } catch (error) {
      report(error);
    } finally {
      button.disabled = false;
    }
  });
}

export function userLink(user) {
  const a = document.createElement("a");
  a.href = "/users/" + encodeURIComponent(user);
  a.textContent = user;
  return a;
}
