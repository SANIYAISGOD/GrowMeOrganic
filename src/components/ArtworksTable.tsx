import React, { useEffect, useState, useRef } from 'react';
import { DataTable } from 'primereact/datatable';
import type { DataTablePageEvent, DataTableSelectionMultipleChangeEvent } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { OverlayPanel } from 'primereact/overlaypanel';
import { Button } from 'primereact/button';
import { InputNumber } from 'primereact/inputnumber';
import type { InputNumberValueChangeEvent } from 'primereact/inputnumber';

// --- Interfaces ---
interface Artwork {
  id: number;
  title: string;
  place_of_origin: string;
  artist_display: string;
  inscriptions: string | null;
  date_start: number;
  date_end: number;
}

interface ApiResponse {
  data: Artwork[];
  pagination: {
    total: number;
    limit: number;
    total_pages: number;
    current_page: number;
  };
}

type SelectionQueue = Record<string, number>;

// --- Component ---
const ArtworksTable: React.FC = () => {
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalRecords, setTotalRecords] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [customSelectCount, setCustomSelectCount] = useState<number | null>(1);
  const [lazyState, setLazyState] = useState({
    first: 0,
    rows: 12,
    page: 1,
  });
  const [queuedSelections, setQueuedSelections] = useState<SelectionQueue>({});
  const op = useRef<OverlayPanel>(null);

  useEffect(() => {
    const fetchAndProcessArtworks = async () => {
      setLoading(true);
      try {
        const response = await fetch(`https://api.artic.edu/api/v1/artworks?page=${lazyState.page}&limit=${lazyState.rows}&fields=id,title,place_of_origin,artist_display,inscriptions,date_start,date_end`);
        const json: ApiResponse = await response.json();
        const fetchedArtworks = json.data;
        setArtworks(fetchedArtworks);
        setTotalRecords(json.pagination.total);

        const pageKey = String(lazyState.page);
        if (queuedSelections[pageKey] && fetchedArtworks.length > 0) {
          const countToSelect = queuedSelections[pageKey];
          const idsToSelect = fetchedArtworks.slice(0, countToSelect).map(art => art.id);
          setSelectedIds(prevIds => new Set([...prevIds, ...idsToSelect]));
          setQueuedSelections(prevQueue => {
            const newQueue = { ...prevQueue };
            delete newQueue[pageKey];
            return newQueue;
          });
        }
      } catch (error) {
        console.error("Failed to fetch artworks:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchAndProcessArtworks();
  }, [lazyState, queuedSelections]);

  const onPage = (event: DataTablePageEvent) => {
    setLazyState({ ...event, page: event.page ? event.page + 1 : 1 });
  };
  
  const onSelectionChange = (e: DataTableSelectionMultipleChangeEvent<Artwork[]>) => {
    const newSelectedPageObjects = Array.isArray(e.value) ? e.value : [];
    const newSelectedPageIds = new Set(newSelectedPageObjects.map(art => art.id));
    const currentPageIds = new Set(artworks.map(art => art.id));
    const otherPageSelectedIds = new Set([...selectedIds].filter(id => !currentPageIds.has(id)));
    setSelectedIds(new Set([...otherPageSelectedIds, ...newSelectedPageIds]));
  };

const handleCustomSelect = () => {
    const targetTotal = customSelectCount || 0;
    // Calculate how many new rows we actually need to select
    const totalToSelect = targetTotal - selectedIds.size;

    if (totalToSelect <= 0) {
      op.current?.hide();
      return;
    }

    const unselectedOnCurrentPage = artworks.filter(art => !selectedIds.has(art.id));
    const newIdsOnThisPage = unselectedOnCurrentPage.slice(0, totalToSelect).map(art => art.id);
    setSelectedIds(prevIds => new Set([...prevIds, ...newIdsOnThisPage]));
    
    let remainingToSelect = totalToSelect - newIdsOnThisPage.length;
    if (remainingToSelect <= 0) {
      op.current?.hide();
      setCustomSelectCount(1);
      return;
    }
    
    const newQueue: SelectionQueue = {};
    let currentPageForQueue = lazyState.page + 1;
    while (remainingToSelect > 0) {
      const numForThisPage = Math.min(remainingToSelect, lazyState.rows);
      newQueue[String(currentPageForQueue)] = numForThisPage;
      remainingToSelect -= numForThisPage;
      currentPageForQueue++;
    }
    setQueuedSelections(newQueue);
    op.current?.hide();
    setCustomSelectCount(1);
  };

  /**
   * NEW: Body template for truncating text with a tooltip on hover.
   * @param text The text to display.
   * @param maxLength The character limit before truncating.
   */
  const truncatingBodyTemplate = (text: string | null, maxLength = 25) => {
    if (!text) {
      return <span className="text-gray-400 italic">N/A</span>;
    }
    const truncated = text.length > maxLength ? `${text.substring(0, maxLength)}...` : text;
    // The 'title' attribute creates the native browser tooltip on hover.
    return <span title={text}>{truncated}</span>;
  };
  const displayedSelectionCount = selectedIds.size + Object.values(queuedSelections).reduce((sum, count) => sum + count, 0);
  const paginatorTemplate = () => {
    // Calculate the range of displayed entries
    const first = lazyState.first + 1;
    const end = Math.min(lazyState.first + lazyState.rows, totalRecords);

    return (
      <div className="flex items-center">
        <span className="text-sm text-gray-700">
          Showing <span className="font-semibold">{first}</span> to <span className="font-semibold">{end}</span> of <span className="font-semibold">{totalRecords.toLocaleString()}</span> entries
        </span>
      </div>
    );
  };
  return (
    <div className="card shadow-md rounded-lg border border-gray-200 bg-white overflow-hidden">
      {/* --- Header --- */}
      <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
        <span className="font-medium text-gray-700">
          Selected: <span className="font-bold text-indigo-600">{displayedSelectionCount}</span> rows
        </span>
        <Button 
          label="Custom Select" 
          icon="pi pi-check-square" 
          onClick={(e) => op.current?.toggle(e)} 
          className="p-button-sm p-button-outlined" 
        />
        <OverlayPanel ref={op}>
          <div className="flex flex-col gap-4 p-4 w-60">
            <label htmlFor="customCount" className="font-semibold text-gray-800">Select Top 'n' Rows</label>
            <InputNumber
              inputId="customCount"
              value={customSelectCount}
              onValueChange={(e: InputNumberValueChangeEvent) => setCustomSelectCount(e.value ?? 1)}
              min={1}
              showButtons
            />
            <Button 
              label="Apply Selection" 
              onClick={handleCustomSelect} 
              className="p-button-sm"
            />
          </div>
        </OverlayPanel>
      </div>
      
      {/* --- PrimeReact DataTable --- */}
      {/* REMOVED overflow-x-auto wrapper */}
      <DataTable
        value={artworks}
        paginatorLeft={paginatorTemplate()}
        paginator
        rows={lazyState.rows}
        totalRecords={totalRecords}
        lazy
        first={lazyState.first}
        onPage={onPage}
        loading={loading}
        selection={artworks.filter(a => selectedIds.has(a.id))}
        onSelectionChange={onSelectionChange}
        dataKey="id"
        rowHover
        showGridlines
        stripedRows
        selectionMode="multiple"
        className="p-datatable-professional"
        // ADDED tableStyle to control layout and prevent horizontal scroll
        tableStyle={{ tableLayout: 'fixed', width: '100%' }}
      >
        <Column selectionMode="multiple" style={{ width: '3.5rem' }} />
        <Column field="title" header="Title" body={(rowData) => truncatingBodyTemplate(rowData.title, 35)} style={{ width: '25%' }}/>
        <Column field="place_of_origin" header="Origin"  body={(rowData) => truncatingBodyTemplate(rowData.place_of_origin, 20)} style={{ width: '15%' }}/>
        <Column field="artist_display" header="Artist" body={(rowData) => truncatingBodyTemplate(rowData.artist_display, 25)} style={{ width: '20%' }}/>
        <Column field="inscriptions" header="Inscriptions" body={(rowData) => truncatingBodyTemplate(rowData.inscriptions, 20)} style={{ width: '15%' }}/>
        <Column field="date_start" header="Start" body={(rowData) => truncatingBodyTemplate(rowData.date_start, 10)} style={{ width: '10%' }}/>
        <Column field="date_end" header="End" body={(rowData) => truncatingBodyTemplate(rowData.date_end, 10)} style={{ width: '10%' }}/>
      </DataTable>

      {/* --- Custom Styles --- */}
      <style>{`
        .p-datatable-professional .p-datatable-thead > tr > th {
          background-color: #f9fafb;
          color: #374151;
          font-weight: 600;
          font-size: 0.8rem;
        }
        .p-datatable-professional .p-column-header-content {
          justify-content: space-between;
        }
        /* UPDATED: CSS for cell truncation */
        /* This is the new, corrected rule */
.p-datatable-professional .p-datatable-tbody > tr > td:not(.p-selection-column) {
  padding: 1rem 1.25rem;
  white-space: nowrap; /* Prevents text from wrapping */
  overflow: hidden; /* Hides content that overflows the cell */
  text-overflow: ellipsis; /* Adds the '...' */
}
        .p-datatable-professional .p-paginator {
          border-top: 1px solid #e5e7eb;
        }
        .p-datatable-professional .p-datatable-tbody > tr.p-highlight {
          background-color: #eef2ff;
          color: #3730a3;
        }
      `}</style>
    </div>
  );
};

export default ArtworksTable;