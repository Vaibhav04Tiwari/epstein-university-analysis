import { useState, useEffect, useMemo } from 'react';
import './index.css';

function App() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [confidenceFilter, setConfidenceFilter] = useState('All');
  const [selectedRow, setSelectedRow] = useState(null);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}extracted_data.json`)
      .then((res) => res.json())
      .then((jsonData) => {
        setData(jsonData);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error fetching data:', err);
        setLoading(false);
      });
  }, []);

  const categories = useMemo(() => {
    const cats = new Set(data.map(item => item.Category));
    return ['All', ...Array.from(cats)].sort();
  }, [data]);

  const filteredData = useMemo(() => {
    return data.filter(item => {
      const matchSearch = item.University.toLowerCase().includes(search.toLowerCase());
      const matchCategory = categoryFilter === 'All' || item.Category === categoryFilter;
      const matchConfidence = confidenceFilter === 'All' || item['Confidence Score'] === confidenceFilter;
      return matchSearch && matchCategory && matchConfidence;
    });
  }, [data, search, categoryFilter, confidenceFilter]);

  if (loading) {
    return <div className="app-container"><div style={{textAlign: 'center', marginTop: '50px'}}>Loading Data...</div></div>;
  }

  return (
    <div className="app-container">
      <header>
        <h1>University Mentions Analysis</h1>
        <p>Extracted entity analysis from the Epstein PDF Document Set</p>
      </header>

      <section className="filters-bar">
        <div className="filter-group">
          <label>Search Institution</label>
          <input 
            type="text" 
            placeholder="Search by university name..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className="filter-group">
          <label>Context Category</label>
          <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
            {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
          </select>
        </div>

        <div className="filter-group">
          <label>Confidence Score</label>
          <select value={confidenceFilter} onChange={e => setConfidenceFilter(e.target.value)}>
            <option value="All">All Scores</option>
            <option value="High">High Confidence</option>
            <option value="Low">Low Confidence (Ambiguous)</option>
          </select>
        </div>
      </section>

      <div style={{marginBottom: '15px', color: 'var(--text-secondary)'}}>
        Showing <strong>{filteredData.length}</strong> results {filteredData.length < data.length ? `(filtered from ${data.length})` : ''}
      </div>

      <div className="data-table-container">
        {filteredData.length === 0 ? (
          <div className="empty-state">
            <h3>No results found</h3>
            <p>Try adjusting your search or filters.</p>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>University</th>
                <th>Context Category</th>
                <th>Document Name</th>
                <th>Page</th>
                <th>Quote Snippet</th>
                <th>Confidence</th>
              </tr>
            </thead>
            <tbody>
              {filteredData.map(item => (
                <tr 
                  key={item.id} 
                  className={item['Confidence Score'] === 'Low' ? 'confidence-low' : ''}
                  onClick={() => setSelectedRow(item)}
                >
                  <td style={{fontWeight: 600}}>{item.University}</td>
                  <td>
                    <span className="badge cat">{item.Category}</span>
                  </td>
                  <td style={{color: 'var(--text-secondary)'}}>{item['Document Name']}</td>
                  <td>{item['Page Number']}</td>
                  <td>
                    <span className="truncate">{item.Quote}</span>
                  </td>
                  <td>
                    <span className={`badge ${item['Confidence Score'] === 'High' ? 'conf-high' : 'conf-low'}`}>
                      {item['Confidence Score']}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selectedRow && (
        <div className="modal-overlay" onClick={() => setSelectedRow(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <h2>{selectedRow.University}</h2>
                <div style={{display: 'flex', gap: '8px', marginTop: '8px'}}>
                  <span className="badge cat">{selectedRow.Category}</span>
                  <span className={`badge ${selectedRow['Confidence Score'] === 'High' ? 'conf-high' : 'conf-low'}`}>
                      {selectedRow['Confidence Score']} Confidence
                  </span>
                </div>
              </div>
              <button className="close-btn" onClick={() => setSelectedRow(null)}>×</button>
            </div>
            
            {selectedRow['Confidence Score'] === 'Low' && (
              <div className="warning-box" style={{marginBottom: '20px'}}>
                <span className="warning-icon">⚠️</span>
                <div>
                  <h4 style={{marginBottom: '4px'}}>Ambiguous Match</h4>
                  <p style={{fontSize: '0.9rem'}}>{selectedRow.Notes || 'This mention lacks a distinct modifier and may be a generic reference.'}</p>
                </div>
              </div>
            )}

            <div className="meta-grid">
              <div className="meta-item">
                <span className="meta-label">Document Reference</span>
                <span className="meta-value">{selectedRow['Document Name']}</span>
              </div>
              <div className="meta-item">
                <span className="meta-label">Page Number</span>
                <span className="meta-value">Page {selectedRow['Page Number']}</span>
              </div>
            </div>

            <div style={{marginTop: '24px'}}>
              <h4 style={{marginBottom: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontSize: '0.85rem', letterSpacing: '0.05em'}}>Extracted Verbatim Quote</h4>
              <div className="quote-box">
                <p>"{selectedRow.Quote}"</p>
              </div>
            </div>

            <div style={{marginTop: '16px'}}>
              <h4 style={{marginBottom: '8px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontSize: '0.85rem', letterSpacing: '0.05em'}}>Pipeline Analysis</h4>
              <p style={{color: '#CBD5E1', fontSize: '0.95rem'}}>{selectedRow['Context Summary']}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
