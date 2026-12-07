import { jsPDF } from 'jspdf'
import { CONSTRUCTION_STAGES, formatCurrency, formatDate } from './constants.js'

const NAVY = [23, 43, 77]
const ORANGE = [245, 158, 11]
const SLATE_DARK = [30, 41, 59]
const SLATE_MUTED = [100, 116, 139]
const SURFACE = [245, 247, 250]
const BORDER = [226, 232, 240]

async function loadImageAsDataUrl(url, maxWidth = 900) {
  if (!url) return null
  try {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    const loaded = await new Promise((resolve, reject) => {
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = url
    })

    const ratio = loaded.width > maxWidth ? maxWidth / loaded.width : 1
    const width = Math.max(1, Math.round(loaded.width * ratio))
    const height = Math.max(1, Math.round(loaded.height * ratio))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(loaded, 0, 0, width, height)

    const isPng = url.toLowerCase().includes('.png')
    return {
      dataUrl: canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.85),
      format: isPng ? 'PNG' : 'JPEG',
      width,
      height,
    }
  } catch {
    return null
  }
}

export async function generateConstructionPdfReport({
  property,
  client,
  activities = [],
  photos = [],
  periodLabel,
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 15
  const contentWidth = pageWidth - margin * 2
  const bottomLimit = pageHeight - 18

  let y = margin

  const addRunningHeader = () => {
    doc.setFillColor(...NAVY)
    doc.rect(0, 0, pageWidth, 12, 'F')
    doc.setFillColor(...ORANGE)
    doc.rect(0, 12, pageWidth, 1.2, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.text('SUGAM CONSTRUCTION — CONSTRUCTION PROGRESS REPORT', margin, 8)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text(property?.title || '', pageWidth - margin, 8, { align: 'right' })
    y = 20
  }

  const ensureSpace = (neededMm) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage()
      addRunningHeader()
    }
  }

  const drawSectionHeading = (title) => {
    ensureSpace(14)
    doc.setFillColor(...ORANGE)
    doc.rect(margin, y, 2.5, 5.5, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(...NAVY)
    doc.text(title, margin + 5, y + 4.3)
    y += 9
  }

  // 1. Top Cover Header Banner
  doc.setFillColor(...NAVY)
  doc.rect(0, 0, pageWidth, 38, 'F')
  doc.setFillColor(...ORANGE)
  doc.rect(0, 38, pageWidth, 2, 'F')

  const logoImg = await loadImageAsDataUrl(`${window.location.origin}/sugam-logo.png`, 360)
  if (logoImg) {
    doc.setFillColor(255, 255, 255)
    doc.roundedRect(margin, 6.5, 25, 25, 3, 3, 'F')
    const logoAspect = logoImg.width / logoImg.height
    let lw = 21
    let lh = lw / logoAspect
    if (lh > 21) {
      lh = 21
      lw = lh * logoAspect
    }
    doc.addImage(
      logoImg.dataUrl,
      logoImg.format,
      margin + (25 - lw) / 2,
      6.5 + (25 - lh) / 2,
      lw,
      lh
    )
  }

  const titleX = logoImg ? margin + 30 : margin
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(17)
  doc.text('SUGAM CONSTRUCTION', titleX, 14)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(245, 158, 11)
  doc.text('Building Trust, One Home at a Time.', titleX, 20)

  doc.setTextColor(226, 232, 240)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('CONSTRUCTION PROGRESS REPORT', titleX, 29)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.text(`Generated: ${formatDate(new Date().toISOString())}`, pageWidth - margin, 14, {
    align: 'right',
  })
  doc.text(`Period: ${periodLabel}`, pageWidth - margin, 20, { align: 'right' })

  y = 47

  // 2. Client & Property Details Two-Column Cards
  const colGap = 6
  const colWidth = (contentWidth - colGap) / 2
  const cardHeight = 46

  // Client Card
  doc.setFillColor(...SURFACE)
  doc.setDrawColor(...BORDER)
  doc.roundedRect(margin, y, colWidth, cardHeight, 3, 3, 'FD')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.5)
  doc.setTextColor(...NAVY)
  doc.text('CLIENT DETAILS', margin + 4, y + 7)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(...SLATE_DARK)
  const clientLines = [
    `Name: ${client?.full_name || 'Unassigned'}`,
    `Email: ${client?.email || 'N/A'}`,
    `Phone: ${client?.phone || 'N/A'}`,
    `Address: ${client?.address || 'N/A'}`,
  ]
  let cy = y + 13
  clientLines.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, colWidth - 8).slice(0, 2)
    doc.text(wrapped, margin + 4, cy)
    cy += wrapped.length * 4.3 + 1.5
  })

  // Property Card
  const rightX = margin + colWidth + colGap
  doc.setFillColor(...SURFACE)
  doc.setDrawColor(...BORDER)
  doc.roundedRect(rightX, y, colWidth, cardHeight, 3, 3, 'FD')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.5)
  doc.setTextColor(...NAVY)
  doc.text('PROPERTY & CONFIGURATION', rightX + 4, y + 7)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(...SLATE_DARK)
  const propSpecs = [
    `Property: ${property?.title || ''}${property?.property_code ? ` (${property.property_code})` : ''}`,
    `Location: ${property?.address || ''}${property?.city ? `, ${property.city}` : ''}`,
    `Config: ${property?.property_type || 'House'} | ${
      property?.area_sqft ? `${property.area_sqft} sq ft` : 'Area TBD'
    } | ${property?.bedrooms ?? '-'} BHK | ${property?.floors ?? 1} Fl`,
    `Schedule: Start ${formatDate(property?.start_date)} | Target ${formatDate(
      property?.expected_completion_date
    )}`,
  ]
  let py = y + 13
  propSpecs.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, colWidth - 8).slice(0, 2)
    doc.text(wrapped, rightX + 4, py)
    py += wrapped.length * 4.3 + 1.5
  })

  y += cardHeight + 8

  // Optional reliable budget line (only if property.budget is present — never invent expenses)
  if (property?.budget !== null && property?.budget !== undefined && property?.budget !== '') {
    ensureSpace(14)
    doc.setFillColor(255, 251, 235)
    doc.setDrawColor(253, 230, 138)
    doc.roundedRect(margin, y, contentWidth, 10, 2.5, 2.5, 'FD')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.setTextColor(146, 64, 14)
    doc.text(
      `Estimated Project Budget (Contract Reference): ${formatCurrency(property.budget)}`,
      margin + 4,
      y + 6.4
    )
    y += 15
  }

  // 3. Construction Progress Summary
  drawSectionHeading('Construction Progress Summary')
  ensureSpace(34)

  const progressPct = Math.max(0, Math.min(100, Number(property?.overall_progress) || 0))
  doc.setFillColor(255, 255, 255)
  doc.setDrawColor(...BORDER)
  doc.roundedRect(margin, y, contentWidth, 28, 3, 3, 'FD')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...NAVY)
  doc.text(`Current Stage: ${property?.current_stage || 'Site Preparation'}`, margin + 5, y + 8)

  doc.setFontSize(12)
  doc.setTextColor(...ORANGE)
  doc.text(`${progressPct}% Complete`, pageWidth - margin - 5, y + 8, { align: 'right' })

  // Progress bar
  const barW = contentWidth - 10
  doc.setFillColor(226, 232, 240)
  doc.roundedRect(margin + 5, y + 12, barW, 4.5, 2, 2, 'F')
  if (progressPct > 0) {
    doc.setFillColor(...NAVY)
    doc.roundedRect(margin + 5, y + 12, Math.max(4, (barW * progressPct) / 100), 4.5, 2, 2, 'F')
  }

  const stageIdx = CONSTRUCTION_STAGES.findIndex(
    (s) => s.toLowerCase() === (property?.current_stage || '').toLowerCase()
  )
  const completedStages = stageIdx > 0 ? CONSTRUCTION_STAGES.slice(0, stageIdx).join(', ') : 'None yet'
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...SLATE_MUTED)
  const stageLine = doc.splitTextToSize(
    `Status: ${(property?.status || 'planning').replace('_', ' ').toUpperCase()}  |  Completed Phases: ${completedStages}`,
    contentWidth - 10
  )
  doc.text(stageLine, margin + 5, y + 22)

  y += 35

  // 4. Daily Activities Completed During Period
  drawSectionHeading(`Daily Construction Activities (${activities.length})`)

  if (activities.length === 0) {
    ensureSpace(16)
    doc.setFillColor(...SURFACE)
    doc.setDrawColor(...BORDER)
    doc.roundedRect(margin, y, contentWidth, 12, 2.5, 2.5, 'FD')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...SLATE_MUTED)
    doc.text('No construction activities were recorded for the selected period.', margin + 5, y + 7.5)
    y += 18
  } else {
    activities.forEach((act) => {
      const descLines = act.description
        ? doc.splitTextToSize(act.description, contentWidth - 10)
        : []
      const remarkLines = act.inspector_notes
        ? doc.splitTextToSize(`Admin Remarks: ${act.inspector_notes}`, contentWidth - 14)
        : []

      const boxHeight =
        16 +
        (descLines.length > 0 ? descLines.length * 4.2 + 3 : 0) +
        (remarkLines.length > 0 ? remarkLines.length * 4.2 + 6 : 0)

      ensureSpace(boxHeight + 4)

      doc.setFillColor(255, 255, 255)
      doc.setDrawColor(...BORDER)
      doc.roundedRect(margin, y, contentWidth, boxHeight, 2.5, 2.5, 'FD')

      // Top metadata row
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8)
      doc.setTextColor(...ORANGE)
      doc.text(formatDate(act.update_date), margin + 5, y + 6)

      doc.setTextColor(...NAVY)
      doc.text(
        `${act.stage_name}  |  ${(act.status || '').replace('_', ' ').toUpperCase()}  |  ${
          act.progress_percentage ?? 0
        }%`,
        pageWidth - margin - 5,
        y + 6,
        { align: 'right' }
      )

      // Work title
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(...NAVY)
      doc.text(act.title || 'Construction Activity', margin + 5, y + 12)

      let cursorY = y + 17
      if (descLines.length > 0) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(8.5)
        doc.setTextColor(...SLATE_DARK)
        doc.text(descLines, margin + 5, cursorY)
        cursorY += descLines.length * 4.2 + 2
      }

      if (remarkLines.length > 0) {
        doc.setFillColor(255, 251, 235)
        doc.roundedRect(margin + 5, cursorY - 1, contentWidth - 10, remarkLines.length * 4.2 + 4, 1.5, 1.5, 'F')
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(8)
        doc.setTextColor(146, 64, 14)
        doc.text(remarkLines, margin + 7, cursorY + 2.8)
      }

      y += boxHeight + 4
    })
  }

  // 5. Construction Photos Gallery
  if (photos.length > 0) {
    y += 3
    drawSectionHeading(`Site Progress Photos (${photos.length})`)

    const photoGap = 6
    const photoCardW = (contentWidth - photoGap) / 2
    const photoImgH = 48
    const photoCardH = photoImgH + 13

    const loadedImages = await Promise.all(
      photos.slice(0, 12).map(async (p) => ({
        meta: p,
        img: await loadImageAsDataUrl(p.signedUrl, 800),
      }))
    )

    const validPhotos = loadedImages.filter((item) => item.img !== null)

    for (let i = 0; i < validPhotos.length; i += 2) {
      ensureSpace(photoCardH + 5)

      for (let col = 0; col < 2; col++) {
        const item = validPhotos[i + col]
        if (!item) break

        const cardX = margin + col * (photoCardW + photoGap)
        doc.setFillColor(255, 255, 255)
        doc.setDrawColor(...BORDER)
        doc.roundedRect(cardX, y, photoCardW, photoCardH, 2.5, 2.5, 'FD')

        // Fit image inside box keeping aspect ratio
        const boxW = photoCardW - 4
        const boxH = photoImgH - 2
        const imgAspect = item.img.width / item.img.height
        let drawW = boxW
        let drawH = drawW / imgAspect
        if (drawH > boxH) {
          drawH = boxH
          drawW = drawH * imgAspect
        }
        const offsetX = cardX + 2 + (boxW - drawW) / 2
        const offsetY = y + 2 + (boxH - drawH) / 2

        doc.addImage(item.img.dataUrl, item.img.format, offsetX, offsetY, drawW, drawH)

        doc.setFont('helvetica', 'bold')
        doc.setFontSize(8)
        doc.setTextColor(...NAVY)
        const cap = doc.splitTextToSize(item.meta.caption || 'Site photo', photoCardW - 6)[0]
        doc.text(cap, cardX + 3, y + photoImgH + 4.5)

        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7.5)
        doc.setTextColor(...SLATE_MUTED)
        doc.text(
          `${item.meta.stage_name || ''} • ${formatDate(item.meta.taken_at || item.meta.created_at)}`,
          cardX + 3,
          y + photoImgH + 9.5
        )
      }

      y += photoCardH + 5
    }
  }

  // 6. Add Page Numbers & Footer on Every Page
  const totalPages = doc.getNumberOfPages()
  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    doc.setPage(pageNum)
    doc.setDrawColor(...BORDER)
    doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...SLATE_MUTED)
    doc.text('Sugam Construction • Building Trust, One Home at a Time.', margin, pageHeight - 8)
    doc.text(`Page ${pageNum} of ${totalPages}`, pageWidth - margin, pageHeight - 8, {
      align: 'right',
    })
  }

  return doc
}
