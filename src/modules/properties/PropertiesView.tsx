import { useState, type FormEvent } from 'react';
import { Building2, Edit3, Plus, Trash2, X, MapPin, BedDouble, Ruler, Wallet, ShieldCheck, UserRound, Home, CalendarDays, Phone, Mail, ImagePlus } from 'lucide-react';
import { copy } from '../../i18n/translations';
import { apiRequest } from '../../lib/api';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/MetricCard';
import type { Language, Property, User } from '../../types';

interface Props {
  user: User;
  lang: Language;
  properties: Property[];
  onRefresh: () => void;
}

export function PropertiesView({ user, lang, properties, onRefresh }: Props) {
  const t = copy[lang];
  const bn = lang === 'bn';
  const [showAdd, setShowAdd] = useState(false);
  const [editingProp, setEditingProp] = useState<Property | null>(null);
  const [selectedProp, setSelectedProp] = useState<Property | null>(null);
  const [propertyPhotos, setPropertyPhotos] = useState<Array<{ id: number; url: string }>>([]);
  const [activePhoto, setActivePhoto] = useState(0);
  const [newPhotos, setNewPhotos] = useState<File[]>([]);
  const [pendingDelete, setPendingDelete] = useState<Property | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [requestDate, setRequestDate] = useState('');
  const [requestMessage, setRequestMessage] = useState('');
  const [requestSubmitting, setRequestSubmitting] = useState(false);
  const [requestNotice, setRequestNotice] = useState('');
  const [requestSent, setRequestSent] = useState(false);

  // Add Property fields
  const [title, setTitle] = useState('');
  const [propType, setPropType] = useState<'residential' | 'commercial'>('residential');
  const [division, setDivision] = useState('Dhaka');
  const [district, setDistrict] = useState('Dhaka');
  const [area, setArea] = useState('Dhanmondi');
  const [address, setAddress] = useState('');
  const [unitNumber, setUnitNumber] = useState('');
  const [numRooms, setNumRooms] = useState('3');
  const [sqft, setSqft] = useState('1200');
  const [baseRent, setBaseRent] = useState('25000');
  const [deposit, setDeposit] = useState('50000');
  const [description, setDescription] = useState('');
  const [propertyPhotoFiles, setPropertyPhotoFiles] = useState<File[]>([]);

  // Edit fields
  const [editTitle, setEditTitle] = useState('');
  const [editStatus, setEditStatus] = useState<'available' | 'occupied' | 'maintenance'>('available');
  const [editRooms, setEditRooms] = useState('3');
  const [editRent, setEditRent] = useState('25000');
  const [editDeposit, setEditDeposit] = useState('50000');
  const [editDesc, setEditDesc] = useState('');

  const handleRentalRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedProp) return;
    setRequestSubmitting(true);
    setRequestNotice('');
    try {
      await apiRequest('/api/rental-requests', {
        method: 'POST',
        body: JSON.stringify({ property_id: selectedProp.id, preferred_move_in_date: requestDate, message: requestMessage }),
      });
      setRequestNotice(bn ? 'আপনার আবেদন বাড়ির মালিকের কাছে পাঠানো হয়েছে।' : 'Your rental request has been sent to the landlord.');
      setRequestSent(true);
      setRequestDate('');
      setRequestMessage('');
      onRefresh();
    } catch (err) {
      setRequestNotice(err instanceof Error ? err.message : 'Unable to send rental request.');
    } finally {
      setRequestSubmitting(false);
    }
  };

  const handleCreateProperty = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const created = await apiRequest<{ property: Property }>('/api/properties', {
        method: 'POST',
        body: JSON.stringify({
          title,
          property_type: propType,
          division,
          district,
          area,
          address,
          unit_number: unitNumber,
          num_rooms: Number(numRooms),
          floor_area_sqft: Number(sqft),
          base_rent_bdt: Number(baseRent),
          security_deposit_bdt: Number(deposit),
          description,
        }),
      });
      if (propertyPhotoFiles.length) {
        const formData = new FormData();
        propertyPhotoFiles.slice(0, 8).forEach((file) => formData.append('photos', file));
        await apiRequest(`/api/properties/${created.property.id}/photos`, { method: 'POST', body: formData });
      }
      setPropertyPhotoFiles([]);
      setTitle('');
      setAddress('');
      setUnitNumber('');
      setDescription('');
      setShowAdd(false);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save property.');
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (p: Property) => {
    setEditingProp(p);
    setEditTitle(p.title);
    setEditStatus(p.status);
    setEditRooms(String(p.num_rooms));
    setEditRent(String(p.base_rent_bdt));
    setEditDeposit(String(p.security_deposit_bdt));
    setEditDesc(p.description || '');
    setError(null);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingProp) return;
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest(`/api/properties/${editingProp.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle,
          status: editStatus,
          num_rooms: Number(editRooms),
          base_rent_bdt: Number(editRent),
          security_deposit_bdt: Number(editDeposit),
          description: editDesc,
        }),
      });
      setEditingProp(null);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update property.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setError(null);
    try {
      await apiRequest(`/api/properties/${pendingDelete.id}`, { method: 'DELETE' });
      if (selectedProp?.id === pendingDelete.id) setSelectedProp(null);
      setPendingDelete(null);
      onRefresh();
    } catch (err) {
      setPendingDelete(null);
      setError(err instanceof Error ? err.message : 'Unable to delete property.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t.workspace.properties}</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {user.role === 'landlord'
              ? bn
                ? 'আপনার আবাসিক ও বাণিজ্যিক সম্পত্তি, কক্ষ সংখ্যা, জামানত ও প্রাপ্যতা পরিচালনা করুন।'
                : 'Manage residential and commercial units, room counts, security deposits, and availability.'
              : bn
              ? 'নিবন্ধিত ভাড়াযোগ্য সম্পত্তি ও আপনার বর্তমান লিজকৃত ইউনিটসমূহ।'
              : 'Available registered listings and units linked to your rental agreements.'}
          </p>
        </div>

        {user.role === 'landlord' && (
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{bn ? 'নতুন সম্পত্তি যোগ করুন' : 'Register Property'}</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
      )}

      {showAdd && user.role === 'landlord' && (
        <form
          onSubmit={handleCreateProperty}
          className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4"
        >
          <div className="text-sm font-bold text-slate-900">
            {bn ? 'নতুন সম্পত্তি নিবন্ধন' : 'Register New Rental Property'}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'সম্পত্তির শিরোনাম' : 'Property Title'}
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Banani Road 11 Apartment"
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'ধরন' : 'Property Type'}
              </label>
              <select
                value={propType}
                onChange={(e) => setPropType(e.target.value as 'residential' | 'commercial')}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="residential">{bn ? 'আবাসিক' : 'Residential'}</option>
                <option value="commercial">{bn ? 'বাণিজ্যিক' : 'Commercial'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{bn ? 'বিভাগ' : 'Division'}</label>
              <input
                required
                value={division}
                onChange={(e) => setDivision(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{bn ? 'জেলা' : 'District'}</label>
              <input
                required
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{bn ? 'এলাকা / থানা' : 'Area'}</label>
              <input
                required
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">{bn ? 'পূর্ণ ঠিকানা' : 'Street Address'}</label>
              <input
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{bn ? 'ফ্ল্যাট / দোকান নম্বর' : 'Unit / Floor'}</label>
              <input
                required
                value={unitNumber}
                onChange={(e) => setUnitNumber(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{bn ? 'কক্ষ সংখ্যা' : 'Rooms'}</label>
              <input
                type="number"
                min={1}
                required
                value={numRooms}
                onChange={(e) => setNumRooms(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{bn ? 'আয়তন (বর্গফুট)' : 'Size (sq ft)'}</label>
              <input
                type="number"
                required
                value={sqft}
                onChange={(e) => setSqft(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{bn ? 'মাসিক ভাড়া (BDT)' : 'Monthly Rent (BDT)'}</label>
              <input
                type="number"
                required
                value={baseRent}
                onChange={(e) => setBaseRent(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{bn ? 'জামানত (BDT)' : 'Security Deposit (BDT)'}</label>
              <input
                type="number"
                required
                value={deposit}
                onChange={(e) => setDeposit(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">{bn ? 'বিবরণ' : 'Property Description'}</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Utilities, elevator, generator backup, parking..."
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="md:col-span-3 space-y-2">
            <label className="block text-xs font-semibold text-slate-700">{bn ? 'সম্পত্তির ছবি (সর্বোচ্চ ৮টি)' : 'Property Photos (up to 8)'}</label>
            <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={(e) => setPropertyPhotoFiles(Array.from(e.target.files || []).slice(0, 8))} className="block w-full text-sm" />
            <p className="text-[11px] text-slate-500">{bn ? 'প্রতি ছবি সর্বোচ্চ ৫ MB। JPG, PNG বা WEBP।' : 'Maximum 5 MB each. JPG, PNG, or WEBP.'}</p>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-4 py-2 rounded-lg border border-[#E5E2DC] text-xs font-semibold text-slate-700 cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold cursor-pointer"
            >
              {bn ? 'সম্পত্তি সংরক্ষণ' : 'Save Property'}
            </button>
          </div>
        </form>
      )}

      {/* Edit Property Panel */}
      {editingProp && (
        <form
          onSubmit={handleSaveEdit}
          className="bg-white border border-[#0F4C3A] rounded-xl p-6 space-y-4"
        >
          <div className="text-sm font-bold text-slate-900">
            {bn ? 'সম্পত্তির তথ্য হালনাগাদ:' : 'Edit Property:'} {editingProp.title}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">{bn ? 'শিরোনাম' : 'Title'}</label>
              <input
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{bn ? 'অবস্থা' : 'Availability'}</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as 'available' | 'occupied' | 'maintenance')}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="available">{t.statuses.available}</option>
                <option value="occupied">{t.statuses.occupied}</option>
                <option value="maintenance">{t.statuses.maintenance}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{bn ? 'কক্ষ' : 'Rooms'}</label>
              <input
                type="number"
                min={1}
                required
                value={editRooms}
                onChange={(e) => setEditRooms(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{bn ? 'ভাড়া (BDT)' : 'Monthly Rent (BDT)'}</label>
              <input
                type="number"
                required
                value={editRent}
                onChange={(e) => setEditRent(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{bn ? 'জামানত (BDT)' : 'Deposit (BDT)'}</label>
              <input
                type="number"
                required
                value={editDeposit}
                onChange={(e) => setEditDeposit(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">{bn ? 'বিবরণ' : 'Description'}</label>
              <input
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingProp(null)}
              className="px-4 py-2 rounded-lg border border-[#E5E2DC] text-xs font-semibold text-slate-700 cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold cursor-pointer"
            >
              {bn ? 'হালনাগাদ সংরক্ষণ' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}

      {properties.length === 0 ? (
        <EmptyState
          icon={<Building2 className="w-8 h-8" />}
          message={bn ? 'কোনো সম্পত্তি পাওয়া যায়নি।' : 'No properties registered yet.'}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {properties.map((p) => (
            <div
              key={p.id}
              className="bg-white border border-[#E5E2DC] rounded-xl overflow-hidden flex flex-col"
            >
              <img
                src={p.image_url}
                alt={p.title}
                referrerPolicy="no-referrer"
                className="w-full h-40 object-cover"
              />
              <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                    <span className="uppercase text-[#0F4C3A]">{p.property_type}</span>
                    <span className="text-slate-600">{t.statuses[p.status] || p.status}</span>
                  </div>
                  <h3 className="font-bold text-slate-900">{p.title}</h3>
                  <p className="text-xs text-slate-600">
                    {p.unit_number} · {p.area}, {p.district}
                  </p>
                  <p className="text-xs text-slate-500">
                    {p.num_rooms} {bn ? 'কক্ষ' : 'rooms'} · {p.floor_area_sqft} sq ft
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E5E2DC] space-y-2.5">
                  <div className="flex items-baseline justify-between">
                    <span className="font-mono-tabular font-bold text-sm text-slate-900">
                      BDT {p.base_rent_bdt.toLocaleString()}/mo
                    </span>
                    <span className="font-mono-tabular text-[11px] text-slate-500">
                      Deposit: BDT {p.security_deposit_bdt.toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={async () => { if (selectedProp?.id === p.id) { setSelectedProp(null); return; } setRequestSent(false); setRequestNotice(''); setSelectedProp(p); setActivePhoto(0); setPropertyPhotos([]); setNewPhotos([]); try { const data = await apiRequest<{ photos: Array<{ id: number; url: string }> }>(`/api/properties/${p.id}/photos`); setPropertyPhotos(data.photos); } catch { setPropertyPhotos(p.image_url ? [{ id: 0, url: p.image_url }] : []); } }}
                      className="text-xs font-semibold text-[#0F4C3A] hover:underline cursor-pointer"
                    >
                      {selectedProp?.id === p.id
                        ? bn
                          ? 'বিবরণ বন্ধ করুন'
                          : 'Hide Details'
                        : bn
                        ? 'বিস্তারিত দেখুন'
                        : 'View Details'}
                    </button>

                    {(user.role === 'admin' || (user.role === 'landlord' && p.landlord_id === user.id)) && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E5E2DC] text-xs font-medium text-slate-700 hover:border-[#0F4C3A] cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>{bn ? 'সম্পাদনা' : 'Edit'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(p)}
                          aria-label="Delete property"
                          className="p-1.5 rounded border border-[#E5E2DC] text-slate-500 hover:text-red-600 hover:border-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedProp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-6"
          role="presentation"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setSelectedProp(null); }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="property-details-title"
            className="relative max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setSelectedProp(null)}
              aria-label={bn ? 'বিস্তারিত বন্ধ করুন' : 'Close property details'}
              className="absolute right-3 top-3 z-10 rounded-full bg-white/95 p-2 text-slate-700 shadow-md transition hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-[1.05fr_0.95fr]">
              <div className="bg-slate-100 p-3 sm:p-4">
                <div className="overflow-hidden rounded-xl bg-slate-200">
                  {((propertyPhotos[activePhoto]?.url) || selectedProp.image_url) ? (
                    <img src={propertyPhotos[activePhoto]?.url || selectedProp.image_url} alt={selectedProp.title} className="h-64 w-full object-cover sm:h-80 md:h-[min(65vh,560px)]" />
                  ) : <div className="flex h-64 items-center justify-center text-slate-400"><Building2 className="h-16 w-16" /></div>}
                </div>
                {propertyPhotos.length > 1 && <div className="mt-3 grid grid-cols-4 gap-2">{propertyPhotos.map((photo, index) => <button key={photo.id} type="button" onClick={() => setActivePhoto(index)} className={`overflow-hidden rounded-lg border-2 ${activePhoto === index ? 'border-[#0F4C3A]' : 'border-transparent'}`}><img src={photo.url} alt={`${selectedProp.title} ${index + 1}`} className="h-16 w-full object-cover" /></button>)}</div>}
                {user.role === 'landlord' && selectedProp.landlord_id === user.id && <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-3"><label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#0F4C3A]"><ImagePlus className="h-4 w-4" />{bn ? 'আরও ছবি যোগ করুন' : 'Add more photos'}<input type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={(e) => setNewPhotos(Array.from(e.target.files || []).slice(0, 8))} /></label><button type="button" disabled={!newPhotos.length} onClick={async () => { const form = new FormData(); newPhotos.forEach((file) => form.append('photos', file)); try { await apiRequest(`/api/properties/${selectedProp.id}/photos`, { method: 'POST', body: form }); const data = await apiRequest<{ photos: Array<{ id: number; url: string }> }>(`/api/properties/${selectedProp.id}/photos`); setPropertyPhotos(data.photos); setNewPhotos([]); } catch (err) { setError(err instanceof Error ? err.message : 'Photo upload failed.'); } }} className="mt-2 rounded-lg bg-[#0F4C3A] px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">{bn ? `আপলোড (${newPhotos.length})` : `Upload (${newPhotos.length})`}</button></div>}
              </div>

              <div className="space-y-6 p-5 sm:p-7">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="rounded-full bg-[#EAF3EF] px-3 py-1 uppercase tracking-wide text-[#0F4C3A]">
                      {selectedProp.property_type === 'residential' ? (bn ? 'আবাসিক' : 'Residential') : (bn ? 'বাণিজ্যিক' : 'Commercial')}
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                      {t.statuses[selectedProp.status] || selectedProp.status}
                    </span>
                  </div>
                  <h2 id="property-details-title" className="pr-8 text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">
                    {selectedProp.title}
                  </h2>
                  <p className="flex items-start gap-2 text-sm text-slate-600">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0F4C3A]" />
                    <span>{[selectedProp.area, selectedProp.district, selectedProp.division].filter(Boolean).join(', ')}</span>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#F4F7F5] p-4">
                    <div className="mb-1 flex items-center gap-2 text-xs text-slate-500"><Wallet className="h-4 w-4" />{bn ? 'মাসিক ভাড়া' : 'Monthly Rent'}</div>
                    <div className="text-lg font-bold text-[#0F4C3A]">৳{selectedProp.base_rent_bdt.toLocaleString()}</div>
                    <div className="text-[11px] text-slate-500">{bn ? 'প্রতি মাসে' : 'per month'}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-4">
                    <div className="mb-1 flex items-center gap-2 text-xs text-slate-500"><ShieldCheck className="h-4 w-4" />{bn ? 'নিরাপত্তা জামানত' : 'Security Deposit'}</div>
                    <div className="text-lg font-bold text-slate-900">৳{selectedProp.security_deposit_bdt.toLocaleString()}</div>
                    <div className="text-[11px] text-slate-500">{bn ? 'এককালীন' : 'one-time'}</div>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">{bn ? 'সম্পত্তির বিবরণ' : 'Property Specifications'}</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
                      <BedDouble className="h-5 w-5 text-[#0F4C3A]" />
                      <div><div className="text-xs text-slate-500">{bn ? 'কক্ষ সংখ্যা' : 'Rooms'}</div><div className="text-sm font-semibold text-slate-900">{selectedProp.num_rooms}</div></div>
                    </div>
                    <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
                      <Ruler className="h-5 w-5 text-[#0F4C3A]" />
                      <div><div className="text-xs text-slate-500">{bn ? 'আয়তন' : 'Floor Area'}</div><div className="text-sm font-semibold text-slate-900">{selectedProp.floor_area_sqft.toLocaleString()} sq ft</div></div>
                    </div>
                    <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
                      <Home className="h-5 w-5 text-[#0F4C3A]" />
                      <div><div className="text-xs text-slate-500">{bn ? 'ইউনিট / ফ্লোর' : 'Unit / Floor'}</div><div className="text-sm font-semibold text-slate-900">{selectedProp.unit_number || '—'}</div></div>
                    </div>
                    <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
                      <CalendarDays className="h-5 w-5 text-[#0F4C3A]" />
                      <div><div className="text-xs text-slate-500">{bn ? 'তালিকাভুক্ত' : 'Listed On'}</div><div className="text-sm font-semibold text-slate-900">{selectedProp.created_at ? new Date(selectedProp.created_at).toLocaleDateString(bn ? 'bn-BD' : 'en-GB') : '—'}</div></div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-slate-900">{bn ? 'সম্পূর্ণ ঠিকানা' : 'Full Address'}</h3>
                  <p className="text-sm leading-6 text-slate-600">{selectedProp.address || '—'}</p>
                  <p className="text-sm text-slate-600">{[selectedProp.area, selectedProp.district, selectedProp.division].filter(Boolean).join(', ')}</p>
                </div>

                {selectedProp.description && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-slate-900">{bn ? 'সম্পত্তির বিস্তারিত বর্ণনা' : 'Full Description'}</h3>
                    <p className="whitespace-pre-wrap text-sm leading-7 text-slate-600">{selectedProp.description}</p>
                  </div>
                )}

                <div className="rounded-xl border border-slate-200 p-4">
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-900"><UserRound className="h-4 w-4 text-[#0F4C3A]" />{bn ? 'বাড়ির মালিক' : 'Landlord'}</h3>
                  <p className="text-sm font-semibold text-slate-800">{selectedProp.landlord_name || (bn ? 'তথ্য দেওয়া হয়নি' : 'Landlord name not provided')}</p>
                  {selectedProp.landlord_verified ? <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700"><ShieldCheck className="h-3 w-3"/>{bn ? 'যাচাইকৃত বাড়িওয়ালা' : 'Verified landlord'}</span> : <span className="mt-1 inline-block text-[11px] text-amber-700">{bn ? 'যাচাই সম্পন্ন হয়নি' : 'Landlord not yet verified'}</span>}
                  {selectedProp.landlord_phone && <a href={`tel:${selectedProp.landlord_phone}`} className="mt-3 flex items-center gap-2 text-sm text-[#0F4C3A] hover:underline"><Phone className="h-4 w-4" />{selectedProp.landlord_phone}</a>}
                  {selectedProp.landlord_email && <a href={`mailto:${selectedProp.landlord_email}`} className="mt-2 flex items-center gap-2 break-all text-sm text-[#0F4C3A] hover:underline"><Mail className="h-4 w-4" />{selectedProp.landlord_email}</a>}
                  {(selectedProp.landlord_address || selectedProp.landlord_city) && <p className="mt-2 text-xs text-slate-500">{[selectedProp.landlord_address, selectedProp.landlord_city].filter(Boolean).join(', ')}</p>}
                  {selectedProp.landlord_bio && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{selectedProp.landlord_bio}</p>}
                </div>

                {user.role === 'tenant' && selectedProp.status === 'available' && (
                  <form onSubmit={handleRentalRequest} className="space-y-3 rounded-xl border border-[#B8D5C8] bg-[#F4F8F5] p-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#0F4C3A]">{bn ? 'এই সম্পত্তি ভাড়া নিতে আগ্রহী?' : 'Interested in renting this property?'}</h3>
                      <p className="mt-1 text-xs text-slate-600">{bn ? 'আপনার আবেদন বাড়ির মালিকের কাছে যাবে। মালিক গ্রহণ করলে চুক্তি তৈরি করা যাবে।' : 'Send an application to the landlord. If approved, the landlord can prepare your rental agreement.'}</p>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">{bn ? 'সম্ভাব্য ওঠার তারিখ' : 'Preferred move-in date'}</label>
                      <input type="date" min={new Date().toISOString().slice(0, 10)} value={requestDate} onChange={(e) => setRequestDate(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">{bn ? 'বার্তা (ঐচ্ছিক)' : 'Message (optional)'}</label>
                      <textarea value={requestMessage} onChange={(e) => setRequestMessage(e.target.value)} maxLength={1000} rows={3} placeholder={bn ? 'নিজের সম্পর্কে বা ভাড়ার প্রয়োজন সম্পর্কে লিখুন...' : 'Introduce yourself or explain your rental needs...'} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
                    </div>
                    {requestNotice && <p role="status" className="text-xs font-medium text-[#0F4C3A]">{requestNotice}</p>}
                    <button type="submit" disabled={requestSubmitting || requestSent} className="w-full rounded-lg bg-[#0F4C3A] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#0B3B2D] disabled:cursor-not-allowed disabled:opacity-50">
                      {requestSubmitting ? (bn ? 'পাঠানো হচ্ছে...' : 'Sending...') : (bn ? 'ভাড়ার আবেদন পাঠান' : 'Send Rental Request')}
                    </button>
                  </form>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedProp(null)}
                  className="w-full rounded-lg bg-[#0F4C3A] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#0B3B2D]"
                >
                  {bn ? 'বন্ধ করুন' : 'Close Details'}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={bn ? 'সম্পত্তি মুছে ফেলার নিশ্চিতকরণ' : 'Confirm Property Deletion'}
        message={
          pendingDelete
            ? bn
              ? `আপনি কি নিশ্চিতভাবে "${pendingDelete.title}" তালিকা থেকে মুছে ফেলতে চান?`
              : `Are you sure you want to permanently delete "${pendingDelete.title}"? Properties with existing rental agreements cannot be deleted.`
            : ''
        }
        confirmLabel={bn ? 'মুছে ফেলুন' : 'Delete Property'}
        cancelLabel={bn ? 'বাতিল' : 'Cancel'}
        destructive
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
