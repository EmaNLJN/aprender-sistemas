struct Abierto {
    largo: u32,
    leido: u32,
}

fn leer_archivo(archivos: &mut [Option<Abierto>], numero: usize, pide: u32) -> Option<u32> {
    if numero >= archivos.len() {
        return None;
    }
    if let Some(abierto) = &mut archivos[numero] {
        let entrega = pide.min(abierto.largo - abierto.leido);
        abierto.leido = abierto.leido + entrega;
        return Some(entrega);
    }
    None
}