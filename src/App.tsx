import { useState, useEffect, ChangeEvent } from 'react';
import { Upload, Download, FileText, Loader2, X, Trash2, Lock, BarChart3, MapPin, Globe } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';

const supabase = createClient(
  process.env.SUPABASE_URL || '',
  process.env.SUPABASE_ANON_KEY || ''
);

export default function App() {
  const [activeTab, setActiveTab] = useState<'upload' | 'download'>('download');
  const [files, setFiles] = useState<any[]>([]);
  const [downloadCounts, setDownloadCounts] = useState<Record<string, number>>({});
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [password, setPassword] = useState('');
  const [analyticsData, setAnalyticsData] = useState<any[]>([]);
  const [detailedDownloads, setDetailedDownloads] = useState<any[]>([]);

  useEffect(() => {
    fetchFiles();
  }, []);

  const fetchFiles = async () => {
    setLoading(true);
    const { data: storageFiles } = await supabase.storage.from('guitar-pdfs').list();
    const { data: downloads } = await supabase.from('downloads').select('*');
    
    if (storageFiles) {
      // Filter out the placeholder file
      const filteredFiles = storageFiles.filter(f => f.name !== '.emptyFolderPlaceholder');
      setFiles(filteredFiles);
      
      const countsMap: Record<string, number> = {};
      downloads?.forEach(d => {
        countsMap[d.file_name] = (countsMap[d.file_name] || 0) + 1;
      });
      setDownloadCounts(countsMap);
      setDetailedDownloads(downloads || []);
      
      // Prepare chart data
      const trend = downloads?.reduce((acc: any, d: any) => {
        const date = d.downloaded_at.split('T')[0];
        acc[date] = (acc[date] || 0) + 1;
        return acc;
      }, {});
      setAnalyticsData(Object.entries(trend || {}).map(([date, count]) => ({ date, count })));
    }
    setLoading(false);
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0) return;
    setUploading(true);
    for (const file of selectedFiles) {
      await supabase.storage.from('guitar-pdfs').upload(`${Date.now()}-${file.name}`, file);
    }
    alert('Files uploaded!');
    setSelectedFiles([]);
    setUploading(false);
    fetchFiles();
  };

  const handleDelete = async (file: any) => {
    if (!confirm('Delete this file?')) return;
    console.log('Attempting to delete file object:', file);
    
    // The path should be the file name if it's at the root
    const path = file.name; 
    console.log('Path to delete:', path);
    
    const { error } = await supabase.storage.from('guitar-pdfs').remove([path]);
    if (error) {
      console.error('Delete failed:', error);
      alert('Delete failed: ' + error.message);
    } else {
      console.log('Delete successful');
      fetchFiles();
    }
  };

  const handleDownload = async (fileName: string) => {
    const { data } = await supabase.storage.from('guitar-pdfs').createSignedUrl(fileName, 60);
    if (data) {
      window.open(data.signedUrl, '_blank');
      
      const res = await fetch('https://ipapi.co/json/');
      const location = await res.json();
      
      await supabase.from('downloads').insert({
        file_name: fileName,
        country: location.country_name,
        city: location.city,
        browser: navigator.userAgent,
        downloaded_at: new Date().toISOString(),
      });
      fetchFiles();
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFBF7] p-8 font-sans text-[#4A3728]">
      <div className="max-w-5xl mx-auto">
        <header className="mb-12 text-center">
          <h1 className="text-4xl font-serif font-bold text-[#2C1E16] mb-2">The Luthier's Library</h1>
          <p className="text-[#8B7355]">Expert guitar experience PDFs for your craft.</p>
        </header>

        <div className="flex justify-center gap-4 mb-10">
          {['download', 'upload'].map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab as any)} className={`px-6 py-2 rounded-full font-medium transition ${activeTab === tab ? 'bg-[#8B7355] text-white' : 'bg-white text-[#4A3728] border border-[#D2B48C]'}`}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)} PDFs
            </button>
          ))}
        </div>

        {activeTab === 'upload' ? (
          <div className="space-y-8">
            <div className="bg-white p-8 rounded-3xl shadow-lg border border-[#D2B48C]">
              {!isAdmin ? (
                <div className="flex flex-col items-center gap-4">
                  <Lock className="w-12 h-12 text-[#8B7355]" />
                  <input type="password" placeholder="Enter Admin Password" value={password} onChange={(e) => setPassword(e.target.value)} className="p-3 rounded-xl border border-[#D2B48C]" />
                  <button onClick={() => password === 'guitar' ? setIsAdmin(true) : alert('Wrong password')} className="bg-[#2C1E16] text-white px-6 py-2 rounded-xl">Unlock</button>
                </div>
              ) : (
                <>
                  <label className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed border-[#D2B48C] rounded-2xl cursor-pointer hover:bg-[#FDFBF7]">
                    <Upload className="w-10 h-10 text-[#8B7355] mb-2" />
                    <input type="file" className="hidden" onChange={(e) => e.target.files && setSelectedFiles(Array.from(e.target.files))} multiple accept=".pdf" />
                  </label>
                  {selectedFiles.length > 0 && (
                    <button onClick={handleUpload} className="w-full mt-6 bg-[#2C1E16] text-white py-3 rounded-xl font-bold">Upload {selectedFiles.length} files</button>
                  )}
                  <h3 className="font-semibold mt-8 mb-4">Manage Files</h3>
                  <ul className="space-y-2">
                    {files.map(file => (
                      <li key={file.id} className="flex justify-between items-center bg-[#FDFBF7] p-3 rounded-lg border border-[#D2B48C]">
                        <span>{file.name}</span>
                        <button onClick={() => handleDelete(file)} className="cursor-pointer"><Trash2 className="w-5 h-5 text-red-400"/></button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
            
            {isAdmin && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="bg-white p-6 rounded-3xl shadow-lg border border-[#D2B48C]">
                  <h3 className="font-semibold text-[#2C1E16] mb-4 flex items-center gap-2"><BarChart3 /> Download Trends</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={analyticsData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis />
                        <Tooltip />
                        <Line type="monotone" dataKey="count" stroke="#8B7355" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="bg-white p-6 rounded-3xl shadow-lg border border-[#D2B48C]">
                  <h3 className="font-semibold text-[#2C1E16] mb-4 flex items-center gap-2"><MapPin /> Recent Downloads</h3>
                  <ul className="space-y-3">
                    {detailedDownloads.slice(-5).reverse().map((d, i) => (
                      <li key={i} className="text-sm border-b border-[#D2B48C] pb-2">
                        <p className="font-medium text-[#2C1E16]">{d.file_name}</p>
                        <p className="text-[#8B7355] flex items-center gap-1"><Globe className="w-3 h-3"/> {d.city}, {d.country} • {new Date(d.downloaded_at).toLocaleString()}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-3xl shadow-lg border border-[#D2B48C] overflow-hidden">
            <div className="p-6 border-b border-[#D2B48C] bg-[#FDFBF7] font-semibold text-[#2C1E16]">Available PDFs</div>
            <table className="w-full text-left">
              <thead className="bg-[#FDFBF7] text-[#8B7355] text-sm uppercase">
                <tr><th className="p-4">File Name</th><th className="p-4 text-right">Downloads</th><th className="p-4 text-center">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-[#D2B48C]">
                {files.map((file) => (
                  <tr key={file.id} className="hover:bg-[#FDFBF7]">
                    <td className="p-4 flex items-center gap-3"><FileText className="w-5 h-5 text-[#8B7355]" />{file.name}</td>
                    <td className="p-4 text-right">{downloadCounts[file.name] || 0}</td>
                    <td className="p-4 text-center"><button onClick={() => handleDownload(file.name)}><Download className="w-5 h-5 text-[#8B7355]" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

