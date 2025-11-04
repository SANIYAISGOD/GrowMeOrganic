import React from 'react';
import ArtworksTable from './components/ArtworksTable';

// Import PrimeReact CSS files
import 'primereact/resources/themes/lara-light-indigo/theme.css';
import 'primereact/resources/primereact.min.css';
import 'primeicons/primeicons.css';

function App() {
  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-white shadow-sm">
        
      </header>
      <main className='py-8 px-4 sm:px-6 lg:px-8'>
        
          <ArtworksTable />
        
      </main>
    </div>
  );
}

export default App;