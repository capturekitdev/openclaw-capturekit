/** Plain-text rendering of CaptureKit Markdown for web_fetch `extractMode: "text"`. */
export function markdownToText(markdown) {
    return markdown
        .replace(/\r\n?/g, "\n")
        .replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n([\s\S]*?)^ {0,3}\1[ \t]*$/gm, "$2")
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/\[([^\]]+)\]\[[^\]]*\]/g, "$1")
        .replace(/^ {0,3}\[[^\]]+\]:\s*\S+.*$/gm, "")
        .replace(/<\/?[A-Za-z][^>]*>/g, "")
        .replace(/^ {0,3}#{1,6}[ \t]+(.*?)[ \t]*#*[ \t]*$/gm, "$1")
        .replace(/^ {0,3}>[ \t]?/gm, "")
        .replace(/^ {0,3}([-*_])([ \t]*\1){2,}[ \t]*$/gm, "")
        .replace(/^([ \t]*)[-*+][ \t]+/gm, "$1- ")
        .replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, "$2")
        .replace(/(^|[^\w*])\*(?=\S)([^*\n]*?\S)\*(?!\w)/g, "$1$2")
        .replace(/(^|[^\w_])_(?=\S)([^_\n]*?\S)_(?!\w)/g, "$1$2")
        .replace(/~~(?=\S)([\s\S]*?\S)~~/g, "$1")
        .replace(/`([^`\n]+)`/g, "$1")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}
