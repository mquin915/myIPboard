from flask import Flask, render_template, request, jsonify, send_file
import pymongo
import os
from datetime import datetime
from bson import ObjectId
import openpyxl
from openpyxl.styles import Font, Alignment, PatternFill
import io
from dotenv import load_dotenv

# 환경변수 로드
load_dotenv()

app = Flask(__name__)
# app.secret_key = os.getenv('SECRET_KEY')

# MongoDB 연결
try:
    client = pymongo.MongoClient(os.getenv('MONGODB_URI'))
    db = client[os.getenv('DATABASE_NAME')]
    collection = db[os.getenv('COLLECTION_NAME')]
    print("MongoDB 연결 성공!")
except Exception as e:
    print(f"MongoDB 연결 실패: {e}")

# 메인 페이지
@app.route('/')
def index():
    return render_template('index.html')

# 모든 데이터 조회
@app.route('/api/data', methods=['GET'])
def get_all_data():
    try:
        # MongoDB에서 모든 데이터 가져오기 (최신순 정렬)
        data = list(collection.find().sort('created_at', -1))
        
        # ObjectId를 문자열로 변환
        for item in data:
            item['_id'] = str(item['_id'])
        
        return jsonify(data)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# 데이터 추가
@app.route('/api/data', methods=['POST'])
def add_data():
    try:
        data = request.json
        
        # 필수 필드 확인
        required_fields = ['siteApp_name', 'addr', 'user_id', 'password', 'etc']
        for field in required_fields:
            if not data.get(field):
                return jsonify({'error': f'{field} 필드는 필수입니다.'}), 400
        
        # 새 문서 생성
        new_document = {
            'siteApp_name': data['siteApp_name'],
            'addr': data['addr'],
            'user_id': data['user_id'],
            'password': data['password'],
            'etc': data['etc'],
            'created_at': datetime.now(),
            'updated_at': datetime.now()
        }
        
        # MongoDB에 저장
        result = collection.insert_one(new_document)
        
        # 생성된 문서의 ID 반환
        new_document['_id'] = str(result.inserted_id)
        
        return jsonify(new_document), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# 데이터 수정
@app.route('/api/data/<data_id>', methods=['PUT'])
def update_data(data_id):
    try:
        data = request.json
        
        # 업데이트할 데이터 준비
        update_data = {
            'siteApp_name': data['siteApp_name'],
            'addr': data['addr'],
            'user_id': data['user_id'],
            'password': data['password'],
            'etc': data['etc'],
            'updated_at': datetime.now()
        }
        
        # MongoDB에서 업데이트
        result = collection.update_one(
            {'_id': ObjectId(data_id)},
            {'$set': update_data}
        )
        
        if result.modified_count == 0:
            return jsonify({'error': '데이터를 찾을 수 없습니다.'}), 404
        
        return jsonify({'message': '성공적으로 수정되었습니다.'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# 데이터 삭제
@app.route('/api/data/<data_id>', methods=['DELETE'])
def delete_data(data_id):
    try:
        # MongoDB에서 삭제
        result = collection.delete_one({'_id': ObjectId(data_id)})
        
        if result.deleted_count == 0:
            return jsonify({'error': '데이터를 찾을 수 없습니다.'}), 404
        
        return jsonify({'message': '성공적으로 삭제되었습니다.'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# 엑셀 파일 다운로드
@app.route('/api/export/excel')
def export_excel():
    try:
        # MongoDB에서 모든 데이터 가져오기
        data = list(collection.find().sort('created_at', -1))
        
        # 워크북 생성
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "사이트 정보"
        
        # 헤더 스타일
        header_font = Font(bold=True, color="FFFFFF")
        header_fill = PatternFill(start_color="366092", end_color="366092", fill_type="solid")
        header_alignment = Alignment(horizontal="center", vertical="center")
        
        # 헤더 작성
        headers = ['번호', '사이트/앱 이름', '주소', 'ID', 'PW', '기타', '생성일', '수정일']
        for col, header in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col, value=header)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = header_alignment
        
        # 데이터 작성
        for row_num, item in enumerate(data, 2):
            ws.cell(row=row_num, column=1, value=row_num-1)  # 번호
            ws.cell(row=row_num, column=2, value=item.get('siteApp_name', ''))
            ws.cell(row=row_num, column=3, value=item.get('addr', ''))
            ws.cell(row=row_num, column=4, value=item.get('user_id', ''))
            ws.cell(row=row_num, column=5, value=item.get('password', ''))
            ws.cell(row=row_num, column=6, value=item.get('etc', ''))
            
            # 날짜 포맷팅
            created_at = item.get('created_at')
            if created_at:
                ws.cell(row=row_num, column=7, value=created_at.strftime('%Y-%m-%d %H:%M'))
            
            updated_at = item.get('updated_at')
            if updated_at:
                ws.cell(row=row_num, column=8, value=updated_at.strftime('%Y-%m-%d %H:%M'))
        
        # 열 너비 자동 조정
        for col in ws.columns:
            max_length = 0
            column = col[0].column_letter
            for cell in col:
                try:
                    if len(str(cell.value)) > max_length:
                        max_length = len(str(cell.value))
                except:
                    pass
            adjusted_width = min(max_length + 2, 50)
            ws.column_dimensions[column].width = adjusted_width
        
        # 메모리에 저장
        output = io.BytesIO()
        wb.save(output)
        output.seek(0)
        
        # 파일명 생성 (현재 날짜 포함)
        filename = f"사이트정보_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
        
        return send_file(
            output,
            mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            as_attachment=True,
            download_name=filename
        )
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)