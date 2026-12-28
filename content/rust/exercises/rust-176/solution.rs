fn mudanza(tabla: &[usize]) -> Vec<usize> {
    let cajones = tabla.len() * 2;
    let mut nueva = vec![0; cajones];
    for i in 0..tabla.len() {
        if tabla[i] != 0 {
            let mut lugar = tabla[i] % cajones;
            while nueva[lugar] != 0 {
                lugar = (lugar + 1) % cajones;
            }
            nueva[lugar] = tabla[i];
        }
    }
    nueva
}