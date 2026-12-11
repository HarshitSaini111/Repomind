const GITHUB_URL_REGEX = /^https?:\/\/(www\.)?github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/?$/

export function validateGithubUrl(url) {
  if (!url || !url.trim()) {
    return { valid: false, owner: null, name: null, error: 'Please enter a GitHub repository URL' }
  }

  const trimmed = url.trim()

  if (!GITHUB_URL_REGEX.test(trimmed)) {
    return {
      valid: false,
      owner: null,
      name: null,
      error: 'Please enter a valid GitHub repository URL (e.g. https://github.com/owner/repo)',
    }
  }

  // Parse owner and name
  const parts = trimmed.replace(/\/$/, '').split('/')
  const name = parts[parts.length - 1]
  const owner = parts[parts.length - 2]

  return { valid: true, owner, name, error: null }
}

export default validateGithubUrl
