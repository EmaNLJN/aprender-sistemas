fn donde_termina(mapa: &[usize], pagina: usize, maquinas: u64) -> usize {
    let mut visitada_en: Vec<Option<usize>> = vec![None; mapa.len()];
    let mut camino: Vec<usize> = Vec::new();
    let mut actual = pagina;
    while (camino.len() as u64) < maquinas {
        if let Some(entrada) = visitada_en[actual] {
            let vuelta = camino.len() - entrada;
            let resto = (maquinas - entrada as u64) % vuelta as u64;
            return camino[entrada + resto as usize];
        }
        visitada_en[actual] = Some(camino.len());
        camino.push(actual);
        actual = mapa[actual];
    }
    actual
}
