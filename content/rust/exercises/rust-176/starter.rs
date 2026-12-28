fn mudanza(tabla: &[usize]) -> Vec<usize> {
    let cajones = tabla.len() * 2;
    let mut nueva = vec![0; cajones];
    for i in 0..tabla.len() {
        if tabla[i] != 0 {
            todo!("encontrar el cajón nuevo de esta clave, y guardarla")
        }
    }
    nueva
}