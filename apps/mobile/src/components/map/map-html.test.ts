import { buildMapHtml, parseMapEvent } from './map-html';

describe('map html', () => {
  it('config script ke andar safe (</script> se HTML nahi tootta)', () => {
    const html = buildMapHtml({
      center: { lat: 28.4, lng: 77.0 },
      pins: [{ id: '1', lat: 28.4, lng: 77, label: '₹1 Cr', title: '</script><b>x' }],
    });
    expect(html).not.toContain('</script><b>');
    expect(html).toContain('\\u003c/script>');
  });

  it('sirf apne map ke events maanta hai', () => {
    expect(parseMapEvent('{"source":"yb-map","type":"pin","id":"a1"}')).toEqual({
      type: 'pin',
      id: 'a1',
    });
    expect(parseMapEvent({ source: 'yb-map', type: 'move', lat: 28.1, lng: 77.2 })).toEqual({
      type: 'move',
      lat: 28.1,
      lng: 77.2,
    });
    expect(parseMapEvent('{"type":"pin","id":"a1"}')).toBeNull(); // kisi aur iframe ka
    expect(parseMapEvent({ source: 'yb-map', type: 'move', lat: '28' })).toBeNull();
    expect(parseMapEvent('kachra')).toBeNull();
  });
});
