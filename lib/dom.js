// Element models - an element model is {"html": tag} or {"svg": tag} (with "attr", its attributes - a null value's
// attribute is omitted; "elem", its content's element models; and "on", its event listeners - all optional),
// {"text": text}, null (nothing), or an array of element models


const svgNamespace = 'http://www.w3.org/2000/svg';


// Render element models as an element's content
export function renderElements(parent, elements) {
    parent.replaceChildren(...createNodes(parent.ownerDocument, elements));
}


// Create element models' nodes
function createNodes(document, elements) {
    if (elements === null) {
        return [];
    } else if (Array.isArray(elements)) {
        return elements.flatMap((item) => createNodes(document, item));
    } else if ('text' in elements) {
        return [document.createTextNode(elements.text)];
    }
    const element = 'svg' in elements ? document.createElementNS(svgNamespace, elements.svg) : document.createElement(elements.html);
    for (const [name, value] of Object.entries(elements.attr ?? {})) {
        if (value !== null) {
            element.setAttribute(name, value);
        }
    }
    for (const [type, listener] of Object.entries(elements.on ?? {})) {
        element.addEventListener(type, listener);
    }
    element.append(...createNodes(document, elements.elem ?? null));
    return [element];
}


// An HTML element's model
export function html(tag, attr = null, elem = null, on = null) {
    return {'html': tag, attr, elem, on};
}


// An SVG element's model
export function svg(tag, attr = null, elem = null) {
    return {'svg': tag, attr, elem};
}


// A text node's model
export function text(value) {
    return {'text': String(value)};
}


// A link's model
export function link(label, href) {
    return html('a', {href}, text(label));
}


// A model of a link that looks like a button - a page's action that goes to another page
export function buttonLink(label, href) {
    return html('a', {href, 'class': 'button'}, text(label));
}


// A button's model
export function button(label, onClick) {
    return html('button', {'type': 'button'}, text(label), {'click': onClick});
}


// A labeled text input's model - its change listener is optional
export function textInput(id, label, value, size, onChange = null) {
    return html('p', null, [
        html('label', {'for': id}, text(label)),
        html('br'),
        html('input', {id, 'type': 'text', value, size}, null, onChange !== null ? {'change': onChange} : null)
    ]);
}


// A table's classes of right-aligned columns
export function rightColumns(fields) {
    return Object.fromEntries(fields.map((field) => [field, 'right']));
}


// A table's model - the fields are the columns' names, each row is the array of its cells' element models (a string is
// text), and the classes are the columns' cells' classes, by name - "right" (right-aligned) or "wrap" (long text, which
// wraps rather than widening the table past the page)
export function table(fields, rows, classes = {}) {
    const cell = (tag, elem, ixField) => html(
        tag, {'class': classes[fields[ixField]] ?? null}, typeof elem === 'string' ? text(elem) : elem
    );
    return html('div', {'class': 'table'}, html('table', null, [
        html('thead', null, html('tr', null, fields.map((field, ixField) => cell('th', field, ixField)))),
        html('tbody', null, rows.map((row) => html('tr', null, row.map((elem, ixField) => cell('td', elem, ixField)))))
    ]));
}
