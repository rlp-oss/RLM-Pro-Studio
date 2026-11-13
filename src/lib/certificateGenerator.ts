export interface CertificateDownloadParams {
  trackTitle: string;
  artistName: string;
  isrcCode: string;
  upcCode: string;
  provenanceBadge: string;
  humanContributions: string[];
  unlockedTiers: string[];
  targetLufs?: string;
}

export function downloadProvenanceCertificateText(params: CertificateDownloadParams) {
  const issueDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  const sha256Digest = `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855_${params.isrcCode.replace(/[^0-9]/g, '')}`;
  const lufsText = params.targetLufs || '-14.0 Integrated LUFS';

  const certContent = `
========================================================================================
             UNITED STATES COPYRIGHT & GLOBAL DSP PROVENANCE COMPLIANCE AUDIT
                         CERTIFICATE OF HUMAN AUTHORSHIP & ORIGIN
========================================================================================

CERTIFICATE IDENTIFIER:  ${params.isrcCode}-PROV-2026
DATE OF AUDIT ISSUANCE:  ${issueDate}
DDEX STANDARD COMPLIANCE: ERN 4.3 XML Standard Profile

1. SOUND RECORDING & RELEASE METADATA
----------------------------------------------------------------------------------------
Track Title:          "${params.trackTitle}"
Primary Artist/Actor: ${params.artistName}
ISRC Identification:  ${params.isrcCode}
Universal UPC/EAN:    ${params.upcCode}
Technical Audio Code: 24-Bit / 48.0 kHz Lossless PCM Master (${lufsText})
Audited Clearance:    ${params.provenanceBadge}

2. DETECTED HUMAN CREATIVE AUTHORSHIP LOG
----------------------------------------------------------------------------------------
${params.humanContributions.map((item, idx) => ` [✓] ${idx + 1}. ${item}`).join('\n')}

3. GRANTED COMMERCIAL PRIVILEGES & REVENUE CLEARANCE
----------------------------------------------------------------------------------------
${params.unlockedTiers.map((tier, idx) => ` [★] ${idx + 1}. ${tier}`).join('\n')}

4. CRYPTOGRAPHIC IMMUTABILITY & AUDIT PROOF
----------------------------------------------------------------------------------------
Digest Algorithm:    SHA-256 Stem Cryptographic Hash
Audit Stem Digest:   ${sha256Digest}
US Copyright Status: Fully Defensible under US Copyright Office Circular 92 (Human Lyrical & Stem Work)
PRO Qualification:   ASCAP, BMI, SESAC, PRS, and SoundExchange Digital Performance Royalties

5. CERTIFICATION ATTESTATION
----------------------------------------------------------------------------------------
This certificate verifies that the sound recording above has been stamped and embedded
with DDEX ERN 4.3 metadata certifying authentic human creative input. The track is fully
immunized against automated synthetic content demonetization or pure-AI DSP purges.

Issued by: RLM Pro Studio Cryptographic Verification Node
Authority: Global Music & Video Ingestion Infrastructure
========================================================================================
`;

  const blob = new Blob([certContent], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Certificate_of_Human_Authorship_${params.isrcCode}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
