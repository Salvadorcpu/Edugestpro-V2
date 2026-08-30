import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { fetchStudentBulletin } from '../api/grades';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Spinner from '../components/ui/Spinner';
import Select from '../components/ui/Select';
import { ChartBarIcon } from '../components/icons';

const TERM_LABELS = { 1: 'Trimestre 1', 2: 'Trimestre 2', 3: 'Trimestre 3' };

function formatAverage(value) {
  return value !== null && value !== undefined ? value.toFixed(2) : '—';
}

function formatRank(bulletin) {
  return bulletin.rank ? `${bulletin.rank}${bulletin.rank === 1 ? 'er' : 'ème'} / ${bulletin.class_size}` : '—';
}

function formatAnnualRank(bulletin) {
  return bulletin.annual_rank
    ? `${bulletin.annual_rank}${bulletin.annual_rank === 1 ? 'er' : 'ème'} / ${bulletin.annual_class_size}`
    : '—';
}

function formatTermRank(bulletin, t) {
  const rank = bulletin.trimester_ranks?.[t];
  const size = bulletin.trimester_class_sizes?.[t];
  return rank ? `${rank}${rank === 1 ? 'er' : 'ème'}/${size}` : '—';
}

export default function BulletinPage() {
  const { studentId } = useParams();
  const { user, school } = useAuth();
  const canExport = user?.role !== 'teacher';
  const [searchParams, setSearchParams] = useSearchParams();
  const term = searchParams.get('term') || '1';

  const [bulletin, setBulletin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchStudentBulletin(studentId, term)
      .then(setBulletin)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [studentId, term]);

  async function handleDownload() {
    if (!bulletin) return;
    setDownloading(true);
    try {
      const { default: jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const marginX = 48;
      let y = 44;

      doc.setFont(undefined, 'bold');
      doc.setFontSize(12);
      doc.setTextColor(17, 24, 39);
      doc.text('RÉPUBLIQUE CENTRAFRICAINE', pageWidth / 2, y, { align: 'center' });
      y += 14;

      doc.setFont(undefined, 'italic');
      doc.setFontSize(9);
      doc.setTextColor(107, 114, 128);
      doc.text('Unité — Dignité — Travail', pageWidth / 2, y, { align: 'center' });
      y += 20;

      doc.setFont(undefined, 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(107, 114, 128);
      doc.text(school?.name || 'EduGestPro', pageWidth / 2, y, { align: 'center' });
      y += 20;

      doc.setFont(undefined, 'bold');
      doc.setFontSize(16);
      doc.setTextColor(17, 24, 39);
      doc.text('BULLETIN DE NOTES', pageWidth / 2, y, { align: 'center' });
      doc.setFont(undefined, 'normal');
      y += 22;

      doc.setDrawColor(229, 231, 235);
      doc.line(marginX, y, pageWidth - marginX, y);
      y += 18;

      doc.setFontSize(10);
      doc.setTextColor(55, 65, 81);
      doc.text(`Nom : ${bulletin.student.last_name}`, marginX, y);
      doc.text(`Prénom : ${bulletin.student.first_name}`, marginX + 220, y);
      doc.text(`Matricule : ${bulletin.student.matricule || '—'}`, pageWidth - marginX, y, { align: 'right' });
      y += 16;
      doc.text(
        `Classe de : ${bulletin.student.class_name || '—'}${
          bulletin.student.academic_year ? ` (${bulletin.student.academic_year})` : ''
        }`,
        marginX,
        y
      );
      doc.text(TERM_LABELS[bulletin.term], pageWidth - marginX, y, { align: 'right' });
      y += 20;

      doc.setDrawColor(229, 231, 235);
      doc.line(marginX, y, pageWidth - marginX, y);
      y += 16;

      const cols = {
        discipline: { x: marginX, w: 150 },
        professeur: { x: marginX + 150, w: 110 },
        dev: { x: marginX + 260, w: 55 },
        comp: { x: marginX + 315, w: 55 },
        moy: { x: marginX + 370, w: 55 },
        coef: { x: marginX + 425, w: 45 },
        total: { x: marginX + 470, w: 55 },
        appr: { x: marginX + 525, w: pageWidth - marginX - (marginX + 525) },
      };

      doc.setFontSize(9);
      doc.setTextColor(107, 114, 128);
      doc.text('Disciplines', cols.discipline.x, y);
      doc.text('Professeur', cols.professeur.x, y);
      doc.text('Dev.', cols.dev.x + cols.dev.w - 4, y, { align: 'right' });
      doc.text('Comp.', cols.comp.x + cols.comp.w - 4, y, { align: 'right' });
      doc.text('Moy.', cols.moy.x + cols.moy.w - 4, y, { align: 'right' });
      doc.text('Coef', cols.coef.x + cols.coef.w - 4, y, { align: 'right' });
      doc.text('Total', cols.total.x + cols.total.w - 4, y, { align: 'right' });
      doc.text('Appréciations', cols.appr.x, y);
      y += 8;
      doc.setDrawColor(229, 231, 235);
      doc.line(marginX, y, pageWidth - marginX, y);
      y += 16;

      if (bulletin.subjects.length === 0) {
        doc.setFontSize(10);
        doc.setTextColor(107, 114, 128);
        doc.text('Aucune note enregistrée pour ce trimestre.', marginX, y);
        y += 18;
      } else {
        doc.setFontSize(9.5);
        for (const s of bulletin.subjects) {
          doc.setTextColor(17, 24, 39);
          doc.text(s.subject, cols.discipline.x, y);
          doc.setTextColor(75, 85, 99);
          doc.text(s.teacher_name || '—', cols.professeur.x, y);
          doc.text(s.devoir_average !== null ? formatAverage(s.devoir_average) : '—', cols.dev.x + cols.dev.w - 4, y, {
            align: 'right',
          });
          doc.text(
            s.composition_average !== null ? formatAverage(s.composition_average) : '—',
            cols.comp.x + cols.comp.w - 4,
            y,
            { align: 'right' }
          );
          doc.setTextColor(17, 24, 39);
          doc.text(formatAverage(s.average), cols.moy.x + cols.moy.w - 4, y, { align: 'right' });
          doc.setTextColor(75, 85, 99);
          doc.text(String(s.coefficient), cols.coef.x + cols.coef.w - 4, y, { align: 'right' });
          doc.setTextColor(17, 24, 39);
          doc.text(s.total !== null ? formatAverage(s.total) : '—', cols.total.x + cols.total.w - 4, y, {
            align: 'right',
          });
          doc.setTextColor(75, 85, 99);
          doc.text(s.appreciation || '—', cols.appr.x, y);
          y += 18;
        }
      }

      y += 6;
      doc.setDrawColor(229, 231, 235);
      doc.line(marginX, y, pageWidth - marginX, y);
      y += 24;

      doc.setFillColor(238, 242, 255);
      doc.roundedRect(marginX, y, pageWidth - marginX * 2, 40, 6, 6, 'F');
      doc.setFontSize(11);
      doc.setTextColor(55, 48, 163);
      doc.text('Moyenne du trimestre', marginX + 16, y + 17);
      doc.text('Rang', marginX + 200, y + 17);
      doc.text('Moyenne annuelle', marginX + 340, y + 17);
      doc.text('Rang annuel', marginX + 500, y + 17);
      doc.setFontSize(13);
      doc.text(bulletin.overall_average !== null ? formatAverage(bulletin.overall_average) : '—', marginX + 16, y + 33);
      doc.text(formatRank(bulletin), marginX + 200, y + 33);
      doc.text(bulletin.annual_average !== null ? formatAverage(bulletin.annual_average) : '—', marginX + 340, y + 33);
      doc.text(formatAnnualRank(bulletin), marginX + 500, y + 33);
      y += 56;

      doc.setFontSize(9.5);
      doc.setTextColor(75, 85, 99);
      const priorLine = ['1', '2', '3']
        .map(
          (t) =>
            `Trimestre ${t} : ${
              bulletin.trimester_averages[t] !== null ? formatAverage(bulletin.trimester_averages[t]) : '—'
            } (${formatTermRank(bulletin, t)})`
        )
        .join('    ');
      doc.text(priorLine, marginX, y);
      doc.text(`Absentéisme : ${bulletin.absence_hours} h`, pageWidth - marginX, y, { align: 'right' });
      y += 24;

      doc.setDrawColor(209, 213, 219);
      doc.rect(marginX, y, pageWidth - marginX * 2, 40);
      doc.setFontSize(9);
      doc.setTextColor(107, 114, 128);
      doc.text('Conseil de classe :', marginX + 8, y + 15);
      y += 64;

      const sigY = y + 30;
      doc.setDrawColor(156, 163, 175);
      doc.line(marginX, sigY, marginX + 160, sigY);
      doc.setFontSize(10);
      doc.setTextColor(75, 85, 99);
      doc.text('Signature des Parents', marginX + 20, sigY + 15);

      doc.line(pageWidth - marginX - 160, sigY, pageWidth - marginX, sigY);
      doc.text("Chef d'établissement", pageWidth - marginX - 150, sigY + 15);

      doc.save(
        `bulletin-${bulletin.student.first_name}-${bulletin.student.last_name}-T${bulletin.term}.pdf`.replace(
          /\s+/g,
          '-'
        )
      );
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Bulletin"
        description={bulletin ? `${bulletin.student.first_name} ${bulletin.student.last_name}` : ''}
        icon={ChartBarIcon}
        action={
          <div className="flex items-center gap-2 print:hidden">
            <Select value={term} onChange={(e) => setSearchParams({ term: e.target.value })} className="w-auto">
              <option value="1">Trimestre 1</option>
              <option value="2">Trimestre 2</option>
              <option value="3">Trimestre 3</option>
            </Select>
            {canExport && (
              <>
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={!bulletin || downloading}
                  className="rounded-md border border-indigo-200 px-4 py-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
                >
                  {downloading ? 'Génération...' : 'Télécharger'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  Imprimer
                </button>
              </>
            )}
          </div>
        }
      />

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {loading ? (
        <div className="mt-6 flex justify-center p-10">
          <Spinner className="h-6 w-6 text-indigo-500" />
        </div>
      ) : bulletin ? (
        <Card padded className="mt-6 max-w-5xl">
          <div className="border-b border-gray-100 pb-4 text-center">
            <p className="text-xs font-bold uppercase tracking-wide text-gray-800">République Centrafricaine</p>
            <p className="text-xs italic text-gray-500">Unité — Dignité — Travail</p>
            <p className="mt-2 text-sm text-gray-500">{school?.name}</p>
            <h2 className="mt-1 text-lg font-semibold text-gray-900">Bulletin de notes</h2>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-1 border-b border-gray-100 py-4 text-sm">
            <p className="text-gray-700">
              <span className="text-gray-500">Nom :</span> {bulletin.student.last_name}
            </p>
            <p className="text-right text-gray-700">
              <span className="text-gray-500">Matricule :</span> {bulletin.student.matricule || '—'}
            </p>
            <p className="text-gray-700">
              <span className="text-gray-500">Prénom :</span> {bulletin.student.first_name}
            </p>
            <p className="text-right text-gray-700">{TERM_LABELS[bulletin.term]}</p>
            <p className="text-gray-700">
              <span className="text-gray-500">Classe de :</span> {bulletin.student.class_name || 'Non renseignée'}
              {bulletin.student.academic_year ? ` (${bulletin.student.academic_year})` : ''}
            </p>
          </div>

          {bulletin.subjects.length === 0 ? (
            <p className="mt-4 text-sm text-gray-500">Aucune note enregistrée pour ce trimestre.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-gray-200 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="py-2 pr-2">Disciplines</th>
                    <th className="py-2 pr-2">Professeur</th>
                    <th className="py-2 pr-2 text-right">Dev.</th>
                    <th className="py-2 pr-2 text-right">Comp.</th>
                    <th className="py-2 pr-2 text-right">Moy.</th>
                    <th className="py-2 pr-2 text-right">Coef</th>
                    <th className="py-2 pr-2 text-right">Total</th>
                    <th className="py-2">Appréciations</th>
                  </tr>
                </thead>
                <tbody>
                  {bulletin.subjects.map((s) => (
                    <tr key={s.subject} className="border-b border-gray-100">
                      <td className="py-2 pr-2 font-medium text-gray-900">{s.subject}</td>
                      <td className="py-2 pr-2 text-gray-600">{s.teacher_name || '—'}</td>
                      <td className="py-2 pr-2 text-right text-gray-600">{formatAverage(s.devoir_average)}</td>
                      <td className="py-2 pr-2 text-right text-gray-600">{formatAverage(s.composition_average)}</td>
                      <td className="py-2 pr-2 text-right font-medium text-gray-900">{formatAverage(s.average)}</td>
                      <td className="py-2 pr-2 text-right text-gray-600">{s.coefficient}</td>
                      <td className="py-2 pr-2 text-right font-medium text-gray-900">
                        {s.total !== null ? formatAverage(s.total) : '—'}
                      </td>
                      <td className="py-2 text-gray-600">{s.appreciation || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3 rounded-lg bg-indigo-50 px-4 py-3 sm:grid-cols-4">
            <div>
              <p className="text-xs font-semibold uppercase text-indigo-900">Moyenne du trimestre</p>
              <p className="text-lg font-bold text-indigo-900">{formatAverage(bulletin.overall_average)}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-indigo-900">Rang</p>
              <p className="text-lg font-bold text-indigo-900">{formatRank(bulletin)}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-indigo-900">Moyenne annuelle</p>
              <p className="text-lg font-bold text-indigo-900">{formatAverage(bulletin.annual_average)}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-indigo-900">Rang annuel</p>
              <p className="text-lg font-bold text-indigo-900">{formatAnnualRank(bulletin)}</p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-gray-600">
            <span>
              {['1', '2', '3']
                .map(
                  (t) =>
                    `Trimestre ${t} : ${formatAverage(bulletin.trimester_averages[t])} (${formatTermRank(bulletin, t)})`
                )
                .join('   ·   ')}
            </span>
            <span>Absentéisme : {bulletin.absence_hours} h</span>
          </div>

          <div className="mt-4 rounded-lg border border-gray-200 px-4 py-3 text-sm text-gray-500">
            <span className="font-medium text-gray-700">Conseil de classe :</span>
            <div className="mt-6 border-t border-dashed border-gray-300" />
          </div>

          <div className="mt-10 grid grid-cols-2 gap-8 text-center text-sm text-gray-500">
            <div>
              <div className="border-t border-gray-300 pt-1">Signature des Parents</div>
            </div>
            <div>
              <div className="border-t border-gray-300 pt-1">Chef d'établissement</div>
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
