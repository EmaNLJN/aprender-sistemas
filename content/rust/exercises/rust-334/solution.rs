struct Parte {
    casa: usize,
    largo: usize,
    permisos: usize,
}

fn preparar(partes: &[Parte], paginas: usize) -> Option<Vec<usize>> {
    let mut prometido = vec![0; paginas];
    for parte in partes {
        let primera = parte.casa / 16;
        let ultima = (parte.casa + parte.largo - 1) / 16;
        if parte.permisos & 3 == 3 || ultima >= paginas {
            return None;
        }
        for pagina in primera..=ultima {
            if prometido[pagina] != 0 {
                return None;
            }
            prometido[pagina] = parte.permisos;
        }
    }
    Some(prometido)
}