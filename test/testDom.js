import {button, buttonLink, html, link, renderElements, rightColumns, svg, table, text, textInput} from '../lib/dom.js';
import {JSDOM} from 'jsdom';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// Render element models - returns the element they're rendered in
function render(elements) {
    const {document} = new JSDOM('<div id="root">Loading...</div>').window;
    const root = document.getElementById('root');
    renderElements(root, elements);
    return root;
}


test('renderElements', () => {
    const root = render([
        html('p', {'class': 'note', 'title': null}, [text('Hello, '), html('b', null, text('World')), null, [text('!')]]),
        html('br'),
        text(5)
    ]);
    assert.equal(root.innerHTML, '<p class="note">Hello, <b>World</b>!</p><br>5');

    // Rendering replaces the content
    renderElements(root, null);
    assert.equal(root.innerHTML, '');
});


test('renderElements, svg', () => {
    const root = render(svg('svg', {'viewBox': '0 0 10 10'}, svg('circle', {'cx': 5, 'cy': 5, 'r': 4})));
    assert.equal(root.innerHTML, '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"></circle></svg>');
    assert.equal(root.firstChild.namespaceURI, 'http://www.w3.org/2000/svg');
    assert.equal(root.firstChild.firstChild.namespaceURI, 'http://www.w3.org/2000/svg');
    assert.deepEqual(svg('g'), {'svg': 'g', 'attr': null, 'elem': null});
    assert.deepEqual(html('br'), {'html': 'br', 'attr': null, 'elem': null, 'on': null});
});


test('link', () => {
    assert.equal(render(link('A <link>', '#page=stocks')).innerHTML, '<a href="#page=stocks">A &lt;link&gt;</a>');
});


test('buttonLink', () => {
    assert.equal(render(buttonLink('Run Again', '#page=new')).innerHTML, '<a href="#page=new" class="button">Run Again</a>');
});


test('rightColumns', () => {
    assert.deepEqual(rightColumns(['Risk', 'Stocks']), {'Risk': 'right', 'Stocks': 'right'});
});


test('table, no classes', () => {
    assert.equal(
        render(table(['Group'], [['Dow 30']])).innerHTML,
        '<div class="table"><table><thead><tr><th>Group</th></tr></thead><tbody><tr><td>Dow 30</td></tr></tbody></table></div>'
    );
});


test('button', () => {
    let clicks = 0;
    const root = render(button('Click', () => {
        clicks += 1;
    }));
    assert.equal(root.innerHTML, '<button type="button">Click</button>');
    root.firstChild.click();
    assert.equal(clicks, 1);
});


test('textInput', () => {
    let changes = 0;
    const root = render([
        textInput('name', 'The "name"', 'A <value>', 40),
        textInput('months', 'Months', '36', 5, () => {
            changes += 1;
        })
    ]);
    assert.equal(
        root.innerHTML,
        '<p><label for="name">The "name"</label><br><input id="name" type="text" value="A &lt;value&gt;" size="40"></p>' +
        '<p><label for="months">Months</label><br><input id="months" type="text" value="36" size="5"></p>'
    );
    const [nameInput, monthsInput] = root.querySelectorAll('input');
    assert.equal(nameInput.value, 'A <value>');
    nameInput.dispatchEvent(new root.ownerDocument.defaultView.Event('change'));
    assert.equal(changes, 0);
    monthsInput.dispatchEvent(new root.ownerDocument.defaultView.Event('change'));
    assert.equal(changes, 1);
});


test('table', () => {
    const root = render(table(['Stock', 'Months'], [[link('IBM', '#symbol=IBM'), '777'], ['K<O>', '501']], {'Months': 'right'}));
    assert.equal(
        root.innerHTML,
        '<div class="table"><table>' +
        '<thead><tr><th>Stock</th><th class="right">Months</th></tr></thead>' +
        '<tbody>' +
        '<tr><td><a href="#symbol=IBM">IBM</a></td><td class="right">777</td></tr>' +
        '<tr><td>K&lt;O&gt;</td><td class="right">501</td></tr>' +
        '</tbody>' +
        '</table></div>'
    );
});
