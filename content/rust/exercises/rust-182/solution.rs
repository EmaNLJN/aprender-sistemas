fn llega(espera: &[i32], urgencia: i32) -> Vec<i32> {
    let mut guardia = espera.to_vec();
    guardia.push(urgencia);
    let mut lugar = guardia.len() - 1;
    while lugar > 0 && guardia[lugar] > guardia[(lugar - 1) / 2] {
        guardia.swap(lugar, (lugar - 1) / 2);
        lugar = (lugar - 1) / 2;
    }
    guardia
}