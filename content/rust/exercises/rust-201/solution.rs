fn guardar(cajon: &[i32], ficha: i32, capacidad: usize) -> Vec<Vec<i32>> {
    let mut todas: Vec<i32> = Vec::new();
    for i in 0..cajon.len() {
        if cajon[i] < ficha {
            todas.push(cajon[i]);
        }
    }
    todas.push(ficha);
    for i in 0..cajon.len() {
        if cajon[i] > ficha {
            todas.push(cajon[i]);
        }
    }
    if todas.len() <= capacidad {
        vec![todas]
    } else {
        let medio = todas.len() / 2;
        vec![todas[..medio].to_vec(), todas[medio..].to_vec()]
    }
}