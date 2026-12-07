import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const _0xa = i => document.getElementById(i);
let _aL = [];
let ordenActual = { columna: 'nombre', ascendente: true };

// Leer configuración dinámica guardada al activar la licencia en You Control Deportivo
let supaConfig = {};
try {
    const rawSupaConfig = localStorage.getItem('ycd_supa_config');
    if (rawSupaConfig) {
        supaConfig = JSON.parse(rawSupaConfig);
    }
} catch (e) {
    console.warn("No se pudo parsear ycd_supa_config:", e);
}

const licenciaValidada = localStorage.getItem('ycd_licencia_validada');
const empresaID = (
    localStorage.getItem('ycd_club_id') ||
    supaConfig.clubId ||
    localStorage.getItem('youcontrol_empresa_id') ||
    ''
).trim();

const clubNombre = (
    localStorage.getItem('ycd_club_nombre') ||
    supaConfig.clubNombre ||
    localStorage.getItem('control_voley_club_nombre') ||
    empresaID ||
    'CLUB DEPORTIVO'
).trim();

const deporteClub = (
    localStorage.getItem('ycd_deporte') ||
    supaConfig.deporte ||
    ''
).trim();

let supaUrl = (
    supaConfig.supabaseUrl ||
    localStorage.getItem('control_voley_supa_url') ||
    ''
).trim();

let supaKey = (
    supaConfig.supabaseKey ||
    localStorage.getItem('control_voley_supa_key') ||
    ''
).trim();

let supaBucket = (
    supaConfig.bucket ||
    localStorage.getItem('control_voley_supa_bucket') ||
    empresaID.toLowerCase() ||
    'atletas'
).trim();

if (supaUrl) supaUrl = supaUrl.replace(/[\[\]]/g, '').trim();
if (supaKey) supaKey = supaKey.replace(/[\[\]]/g, '').trim();

if (!empresaID || !supaUrl || !supaKey || (licenciaValidada !== null && licenciaValidada !== 'true')) {
    alert("SESIÓN NO AUTORIZADA O CREDENCIALES DE SUPABASE FALTANTES. POR FAVOR, ACTIVE EL SISTEMA NUEVAMENTE.");
    window.location.replace('index.html');
}

const userEmailEl = _0xa('userEmail');
if (userEmailEl) {
    const etiquetaDeporte = deporteClub ? ` · ${deporteClub.toUpperCase()}` : '';
    userEmailEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span> CLUB: ${clubNombre.toUpperCase()}${etiquetaDeporte}`;
}

const supabase = createClient(supaUrl, supaKey);

// Función auxiliar para normalizar textos (eliminar tildes para búsquedas y comparaciones robustas)
function normalizarTexto(texto) {
    if (!texto) return '';
    return texto
        .toString()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
}

async function comprimirYRecortarImagen(file, size = 300, quality = 0.65) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const width = img.width;
        const height = img.height;
        const minDim = Math.min(width, height);
        const startX = (width - minDim) / 2;
        const startY = (height - minDim) / 2;

        canvas.width = size;
        canvas.height = size;

        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, startX, startY, minDim, minDim, 0, 0, size, size);

        canvas.toBlob((blob) => {
          if (!blob) { reject(new Error('ERROR AL COMPRIMIR LA IMAGEN')); return; }
          const compressedFile = new File([blob], `${Date.now()}_atleta.jpg`, { type: 'image/jpeg' });
          resolve(compressedFile);
        }, 'image/jpeg', quality);
      };
      img.onerror = (error) => reject(error);
    };
    reader.onerror = (error) => reject(error);
  });
}

async function cargarAtletas() {
    try {
        const { data, error } = await supabase
            .from('atletas')
            .select('*')
            .order('cedulaIdentidad', { ascending: true });

        if (error) throw error;
        _aL = data || [];
        filterNomina();
    } catch (err) {
        console.error("ERROR AL CARGAR ATLETAS DE SUPABASE:", err.message);
        const nTB = _0xa('nTB');
        if (nTB) {
            nTB.innerHTML = `<tr><td colspan="7" class="text-center py-8 text-rose-500 font-bold">ERROR AL CONECTAR CON LA BASE DE DATOS DE SUPABASE.</td></tr>`;
        }
    }
}

const aForm = _0xa('aForm');
if (aForm) {
    aForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btnSubmit = _0xa('bS');
        const textoOriginalBtn = btnSubmit ? btnSubmit.innerHTML : 'GUARDAR ATLETA';

        if (btnSubmit) {
            btnSubmit.disabled = true;
            btnSubmit.innerHTML = `<i class="fas fa-spinner fa-spin"></i> GUARDANDO...`;
        }

        const idRegistro = _0xa('aId').value;
        const cedula = _0xa('cedulaIdentidad').value.trim();
        const inputArchivo = _0xa('fotoAtleta');
        const archivo = inputArchivo ? inputArchivo.files[0] : null;
        const sedeAtleta = _0xa('sede') ? _0xa('sede').value.trim().toUpperCase() : '';
        
        const sedeClubManual = _0xa('sedeClub') ? _0xa('sedeClub').value.trim().toUpperCase() : '';
        const estatusAtleta = _0xa('estatus') ? _0xa('estatus').value.toUpperCase() : 'ACTIVO';
        
        let urlFoto = _0xa('fotoUrlActual').value;

        try {
            if (archivo) {
                if (btnSubmit) btnSubmit.innerHTML = `<i class="fas fa-spinner fa-spin"></i> SUBIENDO FOTO...`;
                const archivoOptimizado = await comprimirYRecortarImagen(archivo, 300, 0.65);
                const sedeLimpia = (sedeAtleta || 'general').toLowerCase().replace(/[^a-z0-9]/g, '_');
                const fileName = `${sedeLimpia}/${cedula}_${Date.now()}.jpg`;

                const { error: uploadError } = await supabase.storage
                    .from(supaBucket)
                    .upload(fileName, archivoOptimizado, { upsert: true });

                if (uploadError) throw uploadError;

                const { data: publicURLData } = supabase.storage
                    .from(supaBucket)
                    .getPublicUrl(fileName);

                urlFoto = publicURLData.publicUrl;
            }

            const fechaNacVal = _0xa('fechaNacimiento').value;
            const fechaUltPagoVal = _0xa('fechaUltimoPago').value;

            const atletaData = {
                nombre: _0xa('nombre').value.trim().toUpperCase(),
                apellido: _0xa('apellido').value.trim().toUpperCase(),
                cedulaIdentidad: cedula,
                telefono: _0xa('telefono').value.trim().toUpperCase(),
                fechaNacimiento: fechaNacVal ? fechaNacVal : null,
                sede: sedeAtleta,
                sede_club: sedeClubManual,
                estatus: estatusAtleta,
                categoria: _0xa('categoria').value.toUpperCase(),
                genero: _0xa('genero') ? _0xa('genero').value.toUpperCase() : '',
                nroCamiseta: _0xa('nroCamiseta').value.trim(),
                peso: _0xa('peso').value ? parseFloat(_0xa('peso').value) : 0,
                talla: _0xa('talla').value ? parseFloat(_0xa('talla').value) : 0,
                nombreRepresentante: _0xa('nombreRepresentante').value.trim().toUpperCase(),
                cedulaRepresentante: _0xa('cedulaRepresentante').value.trim(),
                telefonoRepresentante: _0xa('telefonoRepresentante').value.trim().toUpperCase(),
                frecuenciaPago: _0xa('frecuenciaPago').value.toUpperCase(),
                montoPago: _0xa('montoPago').value ? parseFloat(_0xa('montoPago').value) : 0,
                fechaUltimoPago: fechaUltPagoVal ? fechaUltPagoVal : null,
                fotoUrl: urlFoto
            };

            if (idRegistro) {
                const { error } = await supabase.from('atletas').update(atletaData).eq('id', idRegistro);
                if (error) throw error;
            } else {
                const { data: existente } = await supabase.from('atletas').select('id').eq('cedulaIdentidad', cedula).maybeSingle();
                if (existente) {
                    alert('YA EXISTE UN ATLETA REGISTRADO CON LA CÉDULA: ' + cedula);
                    if (btnSubmit) {
                        btnSubmit.disabled = false;
                        btnSubmit.innerHTML = textoOriginalBtn;
                    }
                    return;
                }

                const { error } = await supabase.from('atletas').insert([atletaData]);
                if (error) throw error;
            }

            window.resetForm();
            cargarAtletas();
            alert('¡ATLETA GUARDADO CON ÉXITO EN SUPABASE!');
        } catch (err) {
            console.error("ERROR AL GUARDAR:", err);
            alert('ERROR AL GUARDAR EL ATLETA: ' + (err.message || err));
        } finally {
            if (btnSubmit) {
                btnSubmit.disabled = false;
                btnSubmit.innerHTML = textoOriginalBtn;
            }
        }
    });
}

function renderTable(arr) {
  const tb = _0xa('nTB');
  if (!tb) return;
  tb.innerHTML = '';
  
  if (!arr.length) {
      tb.innerHTML = '<tr><td colspan="7" class="text-center py-10 text-slate-400 italic font-semibold">NO HAY ATLETAS REGISTRADOS EN ESTE CLUB.</td></tr>';
      return;
  }

  arr.forEach(k => {
    const tr = document.createElement('tr');
    tr.className = "row-atleta border-b border-slate-100 transition";
    
    const foto = k.fotoUrl || k.foto_url;
    const nombre = (k.nombre || '').toUpperCase();
    const apellido = (k.apellido || '').toUpperCase();
    const cedula = k.cedulaIdentidad || 'N/A';
    const fechaNac = k.fechaNacimiento || k.fecha_nacimiento || 'N/A';
    const rep = (k.nombreRepresentante || 'N/A').toUpperCase();
    const sedeClubVal = (k.sede_club || k.sedeClub || 'N/A').toUpperCase();
    const estatusVal = (k.estatus || 'ACTIVO').toUpperCase();
    const categoriaVal = (k.categoria || 'N/A').toUpperCase();

    let estatusBadge = `<span class="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-lg font-bold text-[10px] border border-emerald-200">ACTIVO</span>`;
    if (estatusVal === 'INACTIVO') {
        estatusBadge = `<span class="px-2 py-0.5 bg-amber-50 text-amber-700 rounded-lg font-bold text-[10px] border border-amber-200">INACTIVO</span>`;
    } else if (estatusVal === 'RETIRADO') {
        estatusBadge = `<span class="px-2 py-0.5 bg-rose-50 text-rose-700 rounded-lg font-bold text-[10px] border border-rose-200">RETIRADO</span>`;
    }

    const avatar = foto
      ? `<img src="${foto}" class="w-10 h-10 rounded-full object-cover shadow-sm border border-brand-cyan">`
      : `<div class="w-10 h-10 rounded-full bg-brand-50 text-brand-electric flex items-center font-black justify-center text-xs border border-brand-electric/20">${(nombre[0]||'')+(apellido[0]||'')}</div>`;

    tr.innerHTML = `
      <td class="px-4 py-3 flex items-center space-x-3 cursor-pointer" onclick="verFicha('${k.id}')">
        ${avatar}
        <div>
          <div class="font-bold text-slate-900 hover:text-brand-electric transition">${nombre} ${apellido}</div>
          <div class="mt-0.5">${estatusBadge}</div>
        </div>
      </td>
      <td class="px-4 py-3 text-slate-600 font-semibold cursor-pointer" onclick="verFicha('${k.id}')">${fechaNac}</td>
      <td class="px-4 py-3 text-brand-electric font-bold cursor-pointer" onclick="verFicha('${k.id}')">${cedula}</td>
      <td class="px-4 py-3 cursor-pointer" onclick="verFicha('${k.id}')"><span class="px-2 py-0.5 bg-brand-50 text-brand-electric rounded-lg font-extrabold text-xs border border-brand-electric/20">${categoriaVal}</span></td>
      <td class="px-4 py-3 text-slate-700 font-semibold cursor-pointer" onclick="verFicha('${k.id}')">${sedeClubVal}</td>
      <td class="px-4 py-3 text-slate-600 cursor-pointer" onclick="verFicha('${k.id}')">${rep}</td>
      <td class="px-4 py-3 text-center space-x-2">
        <button onclick="event.stopPropagation(); editAtleta('${k.id}')" class="font-bold text-xs px-3 py-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 transition shadow-sm">EDITAR</button>
        <button onclick="event.stopPropagation(); deleteAtleta('${k.id}')" class="text-rose-600 hover:text-rose-900 font-bold text-xs bg-rose-50 px-3 py-1.5 rounded-lg hover:bg-rose-100 transition shadow-sm">ELIMINAR</button>
      </td>`;
    tb.appendChild(tr);
  });
}

window.filterNomina = () => {
  const sAt = _0xa('sAt');
  const filtroSedeEl = _0xa('filtroSede');
  const textoBuscado = sAt ? normalizarTexto(sAt.value) : '';
  const sedeFiltro = filtroSedeEl ? filtroSedeEl.value : 'todos';
  
  const f = _aL.filter(x => {
    const coincideSede = (sedeFiltro === 'todos' || x.sede === sedeFiltro);
    
    const nom = normalizarTexto((x.nombre || '') + ' ' + (x.apellido || ''));
    const ci = normalizarTexto(x.cedulaIdentidad || '');
    const rep = normalizarTexto(x.nombreRepresentante || '');
    const sedeClubTexto = normalizarTexto(x.sede_club || x.sedeClub || '');
    const estatusTexto = normalizarTexto(x.estatus || '');
    
    const coincideTexto = nom.includes(textoBuscado) ||
                          ci.includes(textoBuscado) ||
                          rep.includes(textoBuscado) ||
                          sedeClubTexto.includes(textoBuscado) ||
                          estatusTexto.includes(textoBuscado);
                          
    return coincideSede && coincideTexto;
  });

  f.sort((a, b) => {
    let valorA = "";
    let valorB = "";

    if (ordenActual.columna === 'nombre') {
        valorA = ((a.nombre || '') + ' ' + (a.apellido || '')).toUpperCase();
        valorB = ((b.nombre || '') + ' ' + (b.apellido || '')).toUpperCase();
    } else if (ordenActual.columna === 'categoria') {
        valorA = (a.categoria || '').toUpperCase();
        valorB = (b.categoria || '').toUpperCase();
    } else {
        valorA = ((a.nombre || '') + ' ' + (a.apellido || '')).toUpperCase();
        valorB = ((b.nombre || '') + ' ' + (b.apellido || '')).toUpperCase();
    }

    if (valorA < valorB) return ordenActual.ascendente ? -1 : 1;
    if (valorA > valorB) return ordenActual.ascendente ? 1 : -1;
    return 0;
  });

  renderTable(f);
};

window.ordenarPor = function(columna) {
    if (ordenActual.columna === columna) {
        ordenActual.ascendente = !ordenActual.ascendente;
    } else {
        ordenActual.columna = columna;
        ordenActual.ascendente = true;
    }
    filterNomina();
};

window.editAtleta = (id) => {
  const k = _aL.find(x => x.id == id);
  if (!k) return;
  _0xa('aId').value = k.id;
  _0xa('nombre').value = (k.nombre || '').toUpperCase();
  _0xa('apellido').value = (k.apellido || '').toUpperCase();
  _0xa('cedulaIdentidad').value = k.cedulaIdentidad || '';
  _0xa('telefono').value = (k.telefono || '').toUpperCase();
  _0xa('fechaNacimiento').value = k.fechaNacimiento || k.fecha_nacimiento || '';
  if (_0xa('sede')) _0xa('sede').value = (k.sede || '').toUpperCase();
  
  if (_0xa('sedeClub')) {
      _0xa('sedeClub').value = (k.sede_club || k.sedeClub || '').toUpperCase();
  }
  if (_0xa('estatus')) {
      _0xa('estatus').value = (k.estatus || 'ACTIVO').toUpperCase();
  }
  if (_0xa('genero')) {
      _0xa('genero').value = (k.genero || '').toUpperCase();
  }

  _0xa('categoria').value = (k.categoria || '').toUpperCase();
  _0xa('nroCamiseta').value = k.nroCamiseta || k.nro_camiseta || '';
  _0xa('peso').value = k.peso || '';
  _0xa('talla').value = k.talla || '';
  _0xa('nombreRepresentante').value = (k.nombreRepresentante || k.nombre_representante || '').toUpperCase();
  _0xa('cedulaRepresentante').value = k.cedulaRepresentante || k.cedula_representante || '';
  _0xa('telefonoRepresentante').value = (k.telefonoRepresentante || k.telefono_representante || '').toUpperCase();
  _0xa('frecuenciaPago').value = (k.frecuenciaPago || k.frecuencia_pago || 'MENSUAL').toUpperCase();
  _0xa('montoPago').value = k.montoPago || k.monto_pago || '';
  _0xa('fechaUltimoPago').value = k.fechaUltimoPago || k.fecha_ultimo_pago || '';
  _0xa('fotoUrlActual').value = k.fotoUrl || k.foto_url || '';
  
  const fT = _0xa('fT');
  const bS = _0xa('bS');
  const bC = _0xa('bC');

  if (fT) fT.innerHTML = '<i class="fas fa-user-pen text-brand-electric"></i> EDITAR ATLETA';
  if (bS) bS.innerText = 'ACTUALIZAR ATLETA';
  if (bC) bC.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.deleteAtleta = async (id) => {
  if (confirm('¿SEGURO QUE DESEAS ELIMINAR ESTE ATLETA DE SUPABASE?')) {
    try {
      const { error } = await supabase.from('atletas').delete().eq('id', id);
      if (error) throw error;
      cargarAtletas();
    } catch (e) {
      console.error(e);
      alert('ERROR AL ELIMINAR: ' + e.message);
    }
  }
};

window.resetForm = () => {
  const aForm = _0xa('aForm');
  if (aForm) aForm.reset();
  _0xa('aId').value = '';
  _0xa('fotoUrlActual').value = '';
  if (_0xa('estatus')) _0xa('estatus').value = 'ACTIVO';
  if (_0xa('genero')) _0xa('genero').value = '';
  
  const fT = _0xa('fT');
  const bS = _0xa('bS');
  const bC = _0xa('bC');

  if (fT) fT.innerHTML = '<i class="fas fa-user-plus text-brand-electric"></i> REGISTRAR NUEVO ATLETA';
  if (bS) bS.innerText = 'GUARDAR ATLETA';
  if (bC) bC.classList.add('hidden');
};

window.verFicha = function(id) {
    window.location.href = `index_ficha.html?id=${id}`;
};

cargarAtletas();
