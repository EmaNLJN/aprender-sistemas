#[derive(Debug, PartialEq, Clone, Copy)]
struct Hueco {
    casa: usize,
    largo: usize,
}

fn juntar(huecos: &[Hueco]) -> Vec<Hueco> {
    let mut juntos: Vec<Hueco> = vec![];
    for i in 0..huecos.len() {
        if i > 0 && huecos[i - 1].casa + huecos[i - 1].largo == huecos[i].casa {
            let ultimo = juntos.len() - 1;
            juntos[ultimo].largo = juntos[ultimo].largo + huecos[i].largo;
        } else {
            juntos.push(huecos[i]);
        }
    }
    juntos
}