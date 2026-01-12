export function setTitle(title) {
  if (!title) return
  document.title = title
}

export function setMetaDescription(description) {
  if (!description) return
  const tag = document.querySelector('meta[name="description"]')
  if (!tag) return
  tag.setAttribute('content', description)
}

