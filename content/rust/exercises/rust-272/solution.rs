fn atender_falla(mapa: &mut [Option<usize>], pagina: usize, libres: &mut Vec<usize>) -> bool {
    if pagina >= mapa.len() {
        return false;
    }
    if mapa[pagina].is_some() {
        return true;
    }
    if let Some(marco) = libres.pop() {
        mapa[pagina] = Some(marco);
        return true;
    }
    false
}