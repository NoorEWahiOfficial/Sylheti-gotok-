import React, { useState } from 'react';
import { Sparkles, Save, Trash2, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { SYLHET_DISTRICTS } from '../lib/i18n';
import type { AuthUser, BiodataItem, Language } from '../lib/types';

interface BiodataFormProps {
  user: AuthUser;
  existing: BiodataItem | null;
  language: Language;
  onSaved: (biodata: BiodataItem) => void;
  onDeleted: () => void;
}

export function BiodataForm({ user, existing, language, onSaved, onDeleted }: BiodataFormProps) {
  const bn = language === 'bn';

  const [form, setForm] = useState({
    registrationType: existing?.registrationType || user.registrationType || 'bride',
    fullName: existing?.fullName || user.fullName || '',
    dob: existing?.dob || '1998-01-01',
    gender: existing?.gender || user.gender || 'Female',
    religion: existing?.religion || 'Islam',
    maritalStatus: existing?.maritalStatus || 'Unmarried',
    height: existing?.height || '',
    presentAddress: existing?.presentAddress || '',
    permanentAddress: existing?.permanentAddress || '',
    district: existing?.district || SYLHET_DISTRICTS[0],
    upazila: existing?.upazila || '',
    phone: existing?.phone || user.phone || '',
    email: existing?.email || user.email || '',
    educationLevel: existing?.educationLevel || '',
    institution: existing?.institution || '',
    qualifications: existing?.qualifications || '',
    certificatesNote: existing?.certificatesNote || '',
    occupation: existing?.occupation || '',
    profession: existing?.profession || '',
    workplace: existing?.workplace || '',
    incomeRange: existing?.incomeRange || '',
    fatherName: existing?.fatherName || '',
    motherName: existing?.motherName || '',
    familyBackground: existing?.familyBackground || '',
    familyOccupation: existing?.familyOccupation || '',
    familyMembers: existing?.familyMembers || '',
    guardianName: existing?.guardianName || '',
    guardianRelation: existing?.guardianRelation || '',
    guardianPhone: existing?.guardianPhone || '',
    prefAgeMin: existing?.prefAgeMin ?? 20,
    prefAgeMax: existing?.prefAgeMax ?? 35,
    prefEducation: existing?.prefEducation || '',
    prefProfession: existing?.prefProfession || '',
    prefDistrict: existing?.prefDistrict || SYLHET_DISTRICTS[0],
    prefFamily: existing?.prefFamily || '',
    additionalExpectations: existing?.additionalExpectations || '',
    consentToMatchmaking: existing?.consentToMatchmaking ?? true,
  });

  const [saving, setSaving] = useState(false);
  const [aiDrafting, setAiDrafting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const update = (key: string, value: string | number | boolean) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleAiDraft = async () => {
    setAiDrafting(true);
    setError('');
    try {
      const res = await apiRequest<{ draft: string }>('/api/ai/draft-biodata', {
        method: 'POST',
        body: JSON.stringify({
          language,
          registrationType: form.registrationType,
          age: form.dob ? Math.max(18, new Date().getFullYear() - new Date(form.dob).getFullYear()) : undefined,
          educationLevel: form.educationLevel,
          profession: form.profession || form.occupation,
          district: form.district,
          familyBackground: form.familyBackground,
          expectations: form.additionalExpectations,
        }),
      });
      if (res.draft) {
        update('additionalExpectations', res.draft);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI draft unavailable');
    } finally {
      setAiDrafting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const res = await apiRequest<{ biodata: BiodataItem }>('/api/biodata/me', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setSuccess(
        bn
          ? `আপনার বায়োডাটা (${res.biodata.profileCode}) গোপনীয়ভাবে মালিকের ড্যাশবোর্ডে সংরক্ষিত হয়েছে।`
          : `Biodata (${res.biodata.profileCode}) saved privately for Owner review.`
      );
      onSaved(res.biodata);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!existing) return;
    if (!window.confirm(bn ? 'আপনি কি নিশ্চিতভাবে আপনার বায়োডাটা মুছে ফেলতে চান?' : 'Delete your submitted biodata?')) {
      return;
    }
    try {
      await apiRequest('/api/biodata/me', { method: 'DELETE' });
      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white text-[#1F1517] text-[15px] focus:border-[#9E1B32] focus:ring-1 focus:ring-[#9E1B32]/25 transition-colors';
  const labelCls = 'block text-sm font-semibold text-[#1F1517] mb-1.5';

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {error && (
        <div className="rounded-lg bg-[#9E1B32]/10 border border-[#9E1B32]/30 px-4 py-3 text-sm text-[#7C1427]">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-lg bg-[#9E1B32]/10 border border-[#9E1B32]/25 px-4 py-3 text-sm text-[#9E1B32] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {success}
        </div>
      )}

      {/* Section 1: Personal */}
      <section className="space-y-4">
        <h3 className="text-lg font-bold text-[#9E1B32] pb-2 border-b border-[#C4932E]/35">
          01. {bn ? 'ব্যক্তিগত তথ্য' : 'Personal Information'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>{bn ? 'নিবন্ধনের ধরন' : 'Registration Type'}</label>
            <select className={inputCls} value={form.registrationType} onChange={(e) => update('registrationType', e.target.value)}>
              <option value="bride">{bn ? 'পাত্রী (Bride)' : 'Bride'}</option>
              <option value="groom">{bn ? 'পাত্র (Groom)' : 'Groom'}</option>
              <option value="guardian">{bn ? 'অভিভাবক (Guardian)' : 'Guardian'}</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>{bn ? 'পূর্ণ নাম' : 'Full Name'} *</label>
            <input className={inputCls} required value={form.fullName} onChange={(e) => update('fullName', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'জন্মতারিখ (১৮+ বাধ্যতামূলক)' : 'Date of Birth (18+ required)'} *</label>
            <input className={inputCls} type="date" required value={form.dob} onChange={(e) => update('dob', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'লিঙ্গ' : 'Gender'} *</label>
            <select className={inputCls} value={form.gender} onChange={(e) => update('gender', e.target.value)}>
              <option value="Female">{bn ? 'মহিলা' : 'Female'}</option>
              <option value="Male">{bn ? 'পুরুষ' : 'Male'}</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>{bn ? 'ধর্ম' : 'Religion'} *</label>
            <input className={inputCls} required value={form.religion} onChange={(e) => update('religion', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'বৈবাহিক অবস্থা' : 'Marital Status'} *</label>
            <select className={inputCls} value={form.maritalStatus} onChange={(e) => update('maritalStatus', e.target.value)}>
              <option value="Unmarried">{bn ? 'অবিবাহিত' : 'Unmarried'}</option>
              <option value="Divorced">{bn ? 'তালাকপ্রাপ্ত' : 'Divorced'}</option>
              <option value="Widowed">{bn ? 'বিধবা / বিপত্নীক' : 'Widowed'}</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>{bn ? 'উচ্চতা (ঐচ্ছিক)' : 'Height (Optional)'}</label>
            <input className={inputCls} placeholder="5'6&quot;" value={form.height} onChange={(e) => update('height', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'জেলা' : 'District'} *</label>
            <select className={inputCls} value={form.district} onChange={(e) => update('district', e.target.value)}>
              {SYLHET_DISTRICTS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{bn ? 'উপজেলা / থানা' : 'Upazila'} *</label>
            <input className={inputCls} required value={form.upazila} onChange={(e) => update('upazila', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'যোগাযোগের ফোন নম্বর' : 'Contact Number'} *</label>
            <input className={inputCls} required value={form.phone} onChange={(e) => update('phone', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'ইমেইল (ঐচ্ছিক)' : 'Email (Optional)'}</label>
            <input className={inputCls} type="email" value={form.email} onChange={(e) => update('email', e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>{bn ? 'বর্তমান ঠিকানা' : 'Present Address'} *</label>
            <input className={inputCls} required value={form.presentAddress} onChange={(e) => update('presentAddress', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'স্থায়ী ঠিকানা' : 'Permanent Address'} *</label>
            <input className={inputCls} required value={form.permanentAddress} onChange={(e) => update('permanentAddress', e.target.value)} />
          </div>
        </div>
      </section>

      {/* Section 2: Education */}
      <section className="space-y-4">
        <h3 className="text-lg font-bold text-[#9E1B32] pb-2 border-b border-[#C4932E]/35">
          02. {bn ? 'শিক্ষাগত যোগ্যতা' : 'Educational Information'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>{bn ? 'সর্বোচ্চ শিক্ষাগত যোগ্যতা' : 'Education Level'} *</label>
            <input className={inputCls} required placeholder={bn ? 'যেমন: অনার্স / মাস্টার্স / MBBS' : 'e.g. Honours / Masters / MBBS'} value={form.educationLevel} onChange={(e) => update('educationLevel', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'শিক্ষাপ্রতিষ্ঠান' : 'Institution'} *</label>
            <input className={inputCls} required value={form.institution} onChange={(e) => update('institution', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'অন্যান্য যোগ্যতা' : 'Qualifications'}</label>
            <input className={inputCls} value={form.qualifications} onChange={(e) => update('qualifications', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'সনদপত্রের বিবরণ (ঐচ্ছিক)' : 'Certificates Note (Optional)'}</label>
            <input className={inputCls} value={form.certificatesNote} onChange={(e) => update('certificatesNote', e.target.value)} />
          </div>
        </div>
      </section>

      {/* Section 3: Professional */}
      <section className="space-y-4">
        <h3 className="text-lg font-bold text-[#9E1B32] pb-2 border-b border-[#C4932E]/35">
          03. {bn ? 'পেশাগত তথ্য' : 'Professional Information'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>{bn ? 'পেশা / Occupation' : 'Occupation'} *</label>
            <input className={inputCls} required value={form.occupation} onChange={(e) => update('occupation', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'পদবি / Profession' : 'Profession'}</label>
            <input className={inputCls} value={form.profession} onChange={(e) => update('profession', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'কর্মস্থল' : 'Workplace'}</label>
            <input className={inputCls} value={form.workplace} onChange={(e) => update('workplace', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'মাসিক আয় (ঐচ্ছিক)' : 'Income Range (Optional)'}</label>
            <input className={inputCls} value={form.incomeRange} onChange={(e) => update('incomeRange', e.target.value)} />
          </div>
        </div>
      </section>

      {/* Section 4: Family */}
      <section className="space-y-4">
        <h3 className="text-lg font-bold text-[#9E1B32] pb-2 border-b border-[#C4932E]/35">
          04. {bn ? 'পারিবারিক তথ্য' : 'Family Information'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>{bn ? 'পিতার নাম' : "Father's Name"} *</label>
            <input className={inputCls} required value={form.fatherName} onChange={(e) => update('fatherName', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'মাতার নাম' : "Mother's Name"} *</label>
            <input className={inputCls} required value={form.motherName} onChange={(e) => update('motherName', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'পারিবারিক পেশা' : 'Family Occupation'}</label>
            <input className={inputCls} value={form.familyOccupation} onChange={(e) => update('familyOccupation', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'পরিবারের সদস্য সংখ্যা' : 'Number of Family Members'}</label>
            <input className={inputCls} value={form.familyMembers} onChange={(e) => update('familyMembers', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'অভিভাবকের নাম' : 'Guardian Name'}</label>
            <input className={inputCls} value={form.guardianName} onChange={(e) => update('guardianName', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'অভিভাবকের সম্পর্ক ও ফোন' : 'Guardian Relation'}</label>
            <input className={inputCls} placeholder={bn ? 'যেমন: পিতা / বড় ভাই' : 'Father / Brother'} value={form.guardianRelation} onChange={(e) => update('guardianRelation', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'অভিভাবকের ফোন নম্বর' : 'Guardian Phone'}</label>
            <input className={inputCls} value={form.guardianPhone} onChange={(e) => update('guardianPhone', e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>{bn ? 'পারিবারিক বিবরণ' : 'Family Background'}</label>
            <textarea className={inputCls} rows={2} value={form.familyBackground} onChange={(e) => update('familyBackground', e.target.value)} />
          </div>
        </div>
      </section>

      {/* Section 5: Preferences */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#C4932E]/35">
          <h3 className="text-lg font-bold text-[#9E1B32]">
            05. {bn ? 'বিবাহের পছন্দ ও প্রত্যাশা' : 'Marriage Preferences'}
          </h3>
          <button
            type="button"
            onClick={handleAiDraft}
            disabled={aiDrafting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C4932E]/20 hover:bg-[#C4932E]/35 text-[#9E1B32] text-xs font-semibold transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {aiDrafting ? (bn ? 'লিখছে...' : 'Drafting...') : (bn ? 'এআই দিয়ে প্রত্যাশা লিখুন' : 'Draft with AI')}
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className={labelCls}>{bn ? 'সর্বনিম্ন বয়স' : 'Preferred Min Age'}</label>
            <input className={inputCls} type="number" min={18} max={75} value={form.prefAgeMin} onChange={(e) => update('prefAgeMin', Number(e.target.value))} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'সর্বোচ্চ বয়স' : 'Preferred Max Age'}</label>
            <input className={inputCls} type="number" min={18} max={80} value={form.prefAgeMax} onChange={(e) => update('prefAgeMax', Number(e.target.value))} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'পছন্দের শিক্ষা' : 'Preferred Education'}</label>
            <input className={inputCls} value={form.prefEducation} onChange={(e) => update('prefEducation', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{bn ? 'পছন্দের পেশা' : 'Preferred Profession'}</label>
            <input className={inputCls} value={form.prefProfession} onChange={(e) => update('prefProfession', e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>{bn ? 'পছন্দের জেলা' : 'Preferred District'}</label>
            <input className={inputCls} value={form.prefDistrict} onChange={(e) => update('prefDistrict', e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>{bn ? 'পারিবারিক প্রত্যাশা' : 'Family Preferences'}</label>
            <input className={inputCls} value={form.prefFamily} onChange={(e) => update('prefFamily', e.target.value)} />
          </div>
          <div className="md:col-span-4">
            <label className={labelCls}>{bn ? 'অতিরিক্ত প্রত্যাশা ও বিবরণ' : 'Additional Expectations'}</label>
            <textarea className={inputCls} rows={3} value={form.additionalExpectations} onChange={(e) => update('additionalExpectations', e.target.value)} />
          </div>
        </div>
      </section>

      <label className="flex items-start gap-3 p-4 rounded-xl bg-[#9E1B32]/6 border border-[#9E1B32]/20 cursor-pointer">
        <input
          type="checkbox"
          required
          checked={form.consentToMatchmaking}
          onChange={(e) => update('consentToMatchmaking', e.target.checked)}
          className="w-4 h-4 mt-1 accent-[#9E1B32]"
        />
        <span className="text-sm text-[#1F1517]/90">
          {bn
            ? 'আমি নিশ্চিত করছি যে প্রদত্ত তথ্য সঠিক এবং বয়স ১৮ বা তার বেশি। আমি সম্মতি দিচ্ছি যে আমার বায়োডাটা শুধুমাত্র মালিকের (SYLHETI GOTOK) গোপনীয় ড্যাশবোর্ডে সংরক্ষিত থাকবে এবং আমার অনুমতি ছাড়া কোনো ফোন নম্বর বা ছবি অন্য কাউকে দেখানো হবে না।'
            : 'I confirm that all details are accurate and the candidate is 18+. I consent to private review by the SYLHETI GOTOK Owner, and my phone/photo will not be shared without authorized consent.'}
        </span>
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] text-white font-semibold transition-colors disabled:opacity-60 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? (bn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : (bn ? 'বায়োডাটা সংরক্ষণ ও জমা দিন' : 'Save & Submit Biodata')}
        </button>

        {existing && (
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#9E1B32]/40 text-[#9E1B32] hover:bg-[#9E1B32]/10 text-sm font-medium transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            {bn ? 'বায়োডাটা মুছে ফেলুন' : 'Delete My Biodata'}
          </button>
        )}
      </div>
    </form>
  );
}
