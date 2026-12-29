fn paginas_gastadas(escrituras: &[usize]) -> usize {
    let mut vistas: Vec<usize> = vec![];
    for casa in escrituras {
        let pagina = *casa / 4096;
        if !vistas.contains(&pagina) {
            vistas.push(pagina);
        }
    }
    vistas.len()
}