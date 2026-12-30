use std::collections::VecDeque;

fn cuantos_entran(llegadas: &[u32], cupo: usize, turno: u32) -> usize {
    let mut adentro: VecDeque<u32> = VecDeque::new();
    let mut entraron = 0;
    for &llegada in llegadas {
        while let Some(&primera) = adentro.front() {
            if llegada - primera < turno { break; }
            adentro.pop_front();
        }
        if adentro.len() < cupo {
            adentro.push_back(llegada);
            entraron += 1;
        }
    }
    entraron
}
