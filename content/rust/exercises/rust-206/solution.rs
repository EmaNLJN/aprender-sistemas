fn completan(padre: &[usize], fin: &[bool], desde: usize) -> i32 {
    let mut adentro = vec![false; padre.len()];
    adentro[desde] = true;
    let mut cuantas = 0;
    for i in desde..padre.len() {
        if adentro[padre[i]] {
            adentro[i] = true;
        }
        if adentro[i] && fin[i] {
            cuantas = cuantas + 1;
        }
    }
    cuantas
}